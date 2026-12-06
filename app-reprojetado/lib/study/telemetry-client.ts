"use client";

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  ParsedHeartbeat,
  PointerChunk,
  StudyEventEnvelope,
  StudyEventKind,
} from "./event-schema";
import { STUDY_SCHEMA_VERSION } from "./event-schema";
import { redactEventTarget, redactTelemetryPayload } from "./telemetry-redaction";

interface TelemetryDB extends DBSchema {
  events: {
    key: string;
    value: StudyEventEnvelope;
  };
  pointerChunks: {
    key: string;
    value: PointerChunk;
  };
}

const DB_NAME = "moveuff-study-telemetry";
const DB_VERSION = 1;
export const MAX_POINTER_BATCH_BYTES = 48 * 1024;
const MAX_POINTER_CHUNKS_PER_BATCH = 10;

let dbPromise: Promise<IDBPDatabase<TelemetryDB>> | null = null;

function getDb() {
  if (typeof indexedDB === "undefined") return null;
  dbPromise ??= openDB<TelemetryDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("events")) db.createObjectStore("events");
      if (!db.objectStoreNames.contains("pointerChunks")) db.createObjectStore("pointerChunks");
    },
  });
  return dbPromise;
}

function makeId() {
  return crypto.randomUUID();
}

function pointerBatchByteLength(chunks: readonly PointerChunk[]) {
  return new TextEncoder().encode(JSON.stringify({ chunks })).byteLength;
}

export function splitPointerChunksForTransport(chunks: readonly PointerChunk[]) {
  const batches: PointerChunk[][] = [];
  let batch: PointerChunk[] = [];

  for (const chunk of chunks) {
    const candidate = [...batch, chunk];
    const exceedsChunkLimit = candidate.length > MAX_POINTER_CHUNKS_PER_BATCH;
    const exceedsByteLimit = pointerBatchByteLength(candidate) > MAX_POINTER_BATCH_BYTES;
    if (batch.length > 0 && (exceedsChunkLimit || exceedsByteLimit)) {
      batches.push(batch);
      batch = [chunk];
      continue;
    }
    batch = candidate;
  }

  if (batch.length > 0) batches.push(batch);
  return batches;
}

export class TelemetryClient {
  private readonly sessionId: string;
  private readonly clientInstanceId: string;
  private sequenceNo: number;
  private flushTimer: number | null = null;
  private inFlight = false;
  private readonly fallbackEvents: StudyEventEnvelope[] = [];
  private readonly fallbackPointerChunks: PointerChunk[] = [];
  private nextFlushAt = 0;
  private backoffMs = 1_000;

  constructor(sessionId: string) {
    this.sessionId = sessionId;
    const storageKey = "moveuff-study-client-instance";
    const existing = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(storageKey) : null;
    this.clientInstanceId = existing ?? makeId();
    if (!existing && typeof sessionStorage !== "undefined") sessionStorage.setItem(storageKey, this.clientInstanceId);
    const seq = typeof sessionStorage !== "undefined" ? Number(sessionStorage.getItem("moveuff-study-sequence") ?? 0) : 0;
    this.sequenceNo = Number.isFinite(seq) ? seq : 0;
  }

  get clientId() {
    return this.clientInstanceId;
  }

  private nextSequence() {
    this.sequenceNo += 1;
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem("moveuff-study-sequence", String(this.sequenceNo));
    return this.sequenceNo;
  }

  async pendingCounts() {
    let pendingEventCount = this.fallbackEvents.length;
    let pendingPointerChunkCount = this.fallbackPointerChunks.length;
    try {
      const db = await getDb();
      if (db) {
        pendingEventCount += (await db.getAll("events")).filter((event) => event.sessionId === this.sessionId).length;
        pendingPointerChunkCount += (await db.getAll("pointerChunks")).filter((chunk) => chunk.sessionId === this.sessionId).length;
      }
    } catch {
    }
    return { pendingEventCount, pendingPointerChunkCount };
  }

  createEvent(
    kind: StudyEventKind,
    route: string,
    targetId?: string,
    payload: Record<string, unknown> = {},
  ): StudyEventEnvelope {
    return {
      eventId: makeId(),
      schemaVersion: STUDY_SCHEMA_VERSION,
      sessionId: this.sessionId,
      clientInstanceId: this.clientInstanceId,
      sequenceNo: this.nextSequence(),
      kind,
      clientMonotonicMs: performance.now(),
      clientWallTimeIso: new Date().toISOString(),
      route: route.slice(0, 200) || "/",
      targetId: redactEventTarget(targetId),
      payload: redactTelemetryPayload(payload),
    };
  }

  async enqueueEvent(event: StudyEventEnvelope) {
    try {
      const db = await getDb();
      if (db) {
        await db.put("events", event, event.eventId);
        return;
      }
    } catch {
    }
    if (this.fallbackEvents.length < 500) this.fallbackEvents.push(event);
  }

  async track(kind: StudyEventKind, route: string, targetId?: string, payload: Record<string, unknown> = {}) {
    await this.enqueueEvent(this.createEvent(kind, route, targetId, payload));
  }

  async enqueuePointerChunk(chunk: PointerChunk) {
    try {
      const db = await getDb();
      if (db) {
        await db.put("pointerChunks", chunk, chunk.chunkId);
        return;
      }
    } catch {
    }
    if (this.fallbackPointerChunks.length < 100) this.fallbackPointerChunks.push(chunk);
  }

  start() {
    if (this.flushTimer !== null) return;
    this.flushTimer = window.setInterval(() => void this.flush(), 1_000);
    void this.flush();
  }

  stop() {
    if (this.flushTimer !== null) window.clearInterval(this.flushTimer);
    this.flushTimer = null;
  }

  async flush() {
    if (this.inFlight || (typeof navigator !== "undefined" && !navigator.onLine) || Date.now() < this.nextFlushAt) return;
    let db: IDBPDatabase<TelemetryDB> | null = null;
    try {
      db = await getDb();
    } catch {
      db = null;
    }
    this.inFlight = true;
    try {
      const events = db ? (await db.getAll("events")).filter((event) => event.sessionId === this.sessionId) : [...this.fallbackEvents];
      const chunks = db ? (await db.getAll("pointerChunks")).filter((chunk) => chunk.sessionId === this.sessionId) : [...this.fallbackPointerChunks];
      if (events.length) {
        for (let index = 0; index < events.length; index += 50) {
          const batch = events.slice(index, index + 50);
          const response = await fetch(`/api/study/sessions/${this.sessionId}/events`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ events: batch }),
            keepalive: true,
          });
          if (!response.ok) throw new Error(`event flush ${response.status}`);
          const result = (await response.json()) as { acceptedEventIds?: string[]; duplicateEventIds?: string[]; rejected?: string[] };
          const removable = new Set([...(result.acceptedEventIds ?? []), ...(result.duplicateEventIds ?? []), ...(result.rejected ?? [])]);
          if (db) {
            const transaction = db.transaction("events", "readwrite");
            await Promise.all(batch.filter((event) => removable.has(event.eventId)).map((event) => transaction.store.delete(event.eventId)));
            await transaction.done;
          } else {
            this.removeFallbackEvents(removable);
          }
        }
      }
      if (chunks.length) {
        for (const batch of splitPointerChunksForTransport(chunks)) {
          const response = await fetch(`/api/study/sessions/${this.sessionId}/pointer-chunks`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chunks: batch }),
            keepalive: true,
          });
          if (!response.ok) throw new Error(`pointer flush ${response.status}`);
          const result = (await response.json()) as { acceptedChunkIds?: string[]; duplicateChunkIds?: string[]; rejected?: string[] };
          const removable = new Set([...(result.acceptedChunkIds ?? []), ...(result.duplicateChunkIds ?? []), ...(result.rejected ?? [])]);
          if (db) {
            const transaction = db.transaction("pointerChunks", "readwrite");
            await Promise.all(batch.filter((chunk) => removable.has(chunk.chunkId)).map((chunk) => transaction.store.delete(chunk.chunkId)));
            await transaction.done;
          } else {
            this.removeFallbackChunks(removable);
          }
        }
      }
      this.backoffMs = 1_000;
      this.nextFlushAt = 0;
    } catch {
      this.nextFlushAt = Date.now() + this.backoffMs;
      this.backoffMs = Math.min(30_000, this.backoffMs * 2);
    } finally {
      this.inFlight = false;
    }
  }

  private removeFallbackEvents(ids: Set<string>) {
    for (let index = this.fallbackEvents.length - 1; index >= 0; index -= 1) {
      if (ids.has(this.fallbackEvents[index].eventId)) this.fallbackEvents.splice(index, 1);
    }
  }

  private removeFallbackChunks(ids: Set<string>) {
    for (let index = this.fallbackPointerChunks.length - 1; index >= 0; index -= 1) {
      if (ids.has(this.fallbackPointerChunks[index].chunkId)) this.fallbackPointerChunks.splice(index, 1);
    }
  }

  async sendHeartbeat(payload: Omit<ParsedHeartbeat, "clientInstanceId" | "pendingEventCount" | "pendingPointerChunkCount">) {
    const counts = await this.pendingCounts();
    const heartbeat: ParsedHeartbeat = {
      ...payload,
      clientInstanceId: this.clientInstanceId,
      ...counts,
    };
    try {
      const response = await fetch(`/api/study/sessions/${this.sessionId}/heartbeat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(heartbeat),
        keepalive: true,
      });
      if (!response.ok) return false;
      return true;
    } catch {
      return false;
    }
  }

  async flushOnPageHide() {
    await this.flush();
  }
}

export function pointerChunkFromSamples(args: {
  sessionId: string;
  clientInstanceId: string;
  route: string;
  samples: PointerChunk["samples"];
}) {
  if (!args.samples.length) return null;
  const now = performance.now();
  const duration = args.samples.reduce((total, sample) => total + sample.dtMs, 0);
  return {
    chunkId: makeId(),
    sessionId: args.sessionId,
    clientInstanceId: args.clientInstanceId,
    startedMonotonicMs: Math.max(0, now - duration),
    endedMonotonicMs: now,
    route: args.route,
    samples: args.samples,
  } satisfies PointerChunk;
}
