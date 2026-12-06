import { describe, expect, it } from "vitest";
import type { PointerChunk } from "@/lib/study/event-schema";
import {
  MAX_POINTER_BATCH_BYTES,
  splitPointerChunksForTransport,
} from "@/lib/study/telemetry-client";

const uuid = (value: number) => `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;

function pointerChunk(index: number): PointerChunk {
  return {
    chunkId: uuid(index),
    sessionId: uuid(100),
    clientInstanceId: uuid(200),
    startedMonotonicMs: index * 5_000,
    endedMonotonicMs: (index + 1) * 5_000,
    route: `/${"mapa/".repeat(39)}`.slice(0, 200),
    samples: Array.from({ length: 50 }, (_, sampleIndex) => ({
      dtMs: 60_000,
      xNormalized: 0.123456789,
      yNormalized: 0.987654321,
      scrollX: 10_000_000,
      scrollY: 10_000_000,
      viewportWidth: 20_000,
      viewportHeight: 20_000,
      targetId: `target-${sampleIndex}-${"x".repeat(110)}`,
    })),
  };
}

describe("pointer telemetry transport", () => {
  it("splits queued pointer chunks into request bodies below the safe byte limit", () => {
    const chunks = Array.from({ length: 10 }, (_, index) => pointerChunk(index + 1));
    const batches = splitPointerChunksForTransport(chunks);

    expect(batches.flat()).toEqual(chunks);
    expect(batches.every((batch) => batch.length <= 10)).toBe(true);
    expect(batches.every(
      (batch) => new TextEncoder().encode(JSON.stringify({ chunks: batch })).byteLength <= MAX_POINTER_BATCH_BYTES,
    )).toBe(true);
  });
});
