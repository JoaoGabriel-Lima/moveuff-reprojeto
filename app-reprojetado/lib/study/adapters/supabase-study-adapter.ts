import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  ParsedHeartbeat,
  ParsedPointerChunk,
  ParsedStudyEvent,
} from "../event-schema";
import type { ScenarioVersion, SessionStatus, StudyTaskId, TaskRunStatus } from "../domain";
import {
  deriveCounters,
  deriveStudyMetrics,
  getEvidenceProgress,
} from "../metrics";
import {
  addPauseDuration,
  activeDurationMs,
} from "../server-clock";
import type {
  ControlState,
  CreateSessionInput,
  ParticipantState,
  PresenceRecord,
  ResearcherAnnotation,
  SessionAction,
  StorageStatus,
  StoredPointerChunk,
  StoredStudyEvent,
  StudyRepository,
  StudySessionRecord,
  TaskRunRecord,
} from "../repository";
import { isRecentPresence, RepositoryError, seenTargetIds } from "../repository";

type Row = Record<string, any>;

function asSession(row: Row): StudySessionRecord {
  return {
    id: row.id,
    participantCode: row.participant_code,
    scenarioVersion: row.scenario_version,
    appBuild: row.app_build,
    status: row.status,
    consentMetricsAt: row.consent_metrics_at,
    startedAt: row.started_at,
    pausedAt: row.paused_at,
    accumulatedPauseMs: Number(row.accumulated_pause_ms ?? 0),
    closingAt: row.closing_at,
    endedAt: row.ended_at,
    createdAt: row.created_at,
  };
}

function asTask(row: Row): TaskRunRecord {
  return {
    id: row.id,
    sessionId: row.session_id,
    taskId: row.task_id,
    attempt: Number(row.attempt),
    status: row.status,
    startedAt: row.started_at,
    pausedAt: row.paused_at,
    accumulatedPauseMs: Number(row.accumulated_pause_ms ?? 0),
    endedAt: row.ended_at,
    cancelReason: row.cancel_reason,
  };
}

function asPresence(row: Row): PresenceRecord {
  return {
    sessionId: row.session_id,
    clientInstanceId: row.client_instance_id,
    route: row.route,
    selectedBikeId: row.selected_bike_id,
    visibility: row.visibility,
    viewportWidth: Number(row.viewport_width),
    viewportHeight: Number(row.viewport_height),
    pendingEventCount: Number(row.pending_event_count),
    pendingPointerChunkCount: Number(row.pending_pointer_chunk_count),
    lastSeenAt: row.last_seen_at,
  };
}

function asEvent(row: Row): StoredStudyEvent {
  return {
    eventId: row.id,
    schemaVersion: row.schema_version,
    sessionId: row.session_id,
    clientInstanceId: row.client_instance_id,
    sequenceNo: Number(row.sequence_no),
    kind: row.kind,
    clientMonotonicMs: Number(row.client_monotonic_ms),
    clientWallTimeIso: row.client_wall_time,
    route: row.route,
    targetId: row.target_id ?? undefined,
    payload: row.payload ?? {},
    taskRunId: row.task_run_id,
    serverReceivedAt: row.server_received_at,
  };
}

function asPointer(row: Row): StoredPointerChunk {
  return {
    chunkId: row.id,
    sessionId: row.session_id,
    clientInstanceId: row.client_instance_id,
    startedMonotonicMs: Number(row.started_monotonic_ms),
    endedMonotonicMs: Number(row.ended_monotonic_ms),
    route: row.route,
    samples: row.samples ?? [],
    taskRunId: row.task_run_id,
    serverReceivedAt: row.server_received_at,
  };
}

function mapSupabaseError(error: { code?: string; message?: string }, fallback: string): never {
  if (error.code === "23505") {
    throw new RepositoryError("Já existe um registro ativo com esses dados.", 409, "unique_conflict");
  }
  throw new RepositoryError(fallback, 503, "storage_unavailable");
}

export class SupabaseStudyAdapter implements StudyRepository {
  readonly storageStatus: StorageStatus = "online";
  private readonly supabase = createAdminClient();

  private async finalizeExpiredClosingSessions(now: string) {
    const cutoff = new Date(Date.parse(now) - 30_000).toISOString();
    const { error } = await this.supabase
      .from("study_sessions")
      .update({ status: "ended", ended_at: now })
      .eq("status", "closing")
      .lte("closing_at", cutoff);
    if (error) mapSupabaseError(error, "Não foi possível recuperar o encerramento da sessão.");
  }

  async createSession(input: CreateSessionInput) {
    const now = new Date().toISOString();
    await this.finalizeExpiredClosingSessions(now);
    const { data, error } = await this.supabase
      .from("study_sessions")
      .insert({
        participant_code: input.participantCode.toUpperCase(),
        scenario_version: input.scenarioVersion,
        app_build: process.env.NEXT_PUBLIC_STUDY_BUILD || "production",
        status: "running",
        consent_metrics_at: now,
        started_at: now,
      })
      .select()
      .single();
    if (error) mapSupabaseError(error, "Não foi possível criar a sessão.");
    return asSession(data);
  }

  async getSession(sessionId: string) {
    const { data, error } = await this.supabase
      .from("study_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();
    if (error) mapSupabaseError(error, "Não foi possível consultar a sessão.");
    return data ? asSession(data) : null;
  }

  private async requireSession(sessionId: string) {
    const session = await this.getSession(sessionId);
    if (!session) throw new RepositoryError("Sessão não encontrada.", 404, "session_not_found");
    return session;
  }

  private async activeTask(sessionId: string) {
    const { data, error } = await this.supabase
      .from("task_runs")
      .select("*")
      .eq("session_id", sessionId)
      .in("status", ["running", "paused"])
      .maybeSingle();
    if (error) mapSupabaseError(error, "Não foi possível consultar a tarefa.");
    return data ? asTask(data) : null;
  }

  async updateSession(sessionId: string, action: SessionAction) {
    const session = await this.requireSession(sessionId);
    const timestamp = new Date().toISOString();
    const patch: Row = {};
    if (action === "pause") {
      if (session.status !== "running") throw new RepositoryError("A sessão não está em execução.", 409, "invalid_session_transition");
      patch.status = "paused";
      patch.paused_at = timestamp;
      const task = await this.activeTask(sessionId);
      if (task?.status === "running") {
        await this.supabase.from("task_runs").update({ status: "paused", paused_at: timestamp }).eq("id", task.id);
      }
    }
    if (action === "resume") {
      if (session.status !== "paused") throw new RepositoryError("A sessão não está pausada.", 409, "invalid_session_transition");
      patch.status = "running";
      patch.accumulated_pause_ms = addPauseDuration(session.pausedAt, session.accumulatedPauseMs, timestamp);
      patch.paused_at = null;
    }
    if (action === "end") {
      if (!["running", "paused", "closing"].includes(session.status)) throw new RepositoryError("A sessão já foi encerrada.", 409, "invalid_session_transition");
      if (await this.activeTask(sessionId)) {
        throw new RepositoryError("Conclua ou cancele a tarefa ativa antes de encerrar a sessão.", 409, "active_task_exists");
      }
      patch.status = "closing";
      patch.closing_at = session.closingAt ?? timestamp;
      if (session.status === "paused") {
        patch.accumulated_pause_ms = addPauseDuration(session.pausedAt, session.accumulatedPauseMs, timestamp);
        patch.paused_at = null;
      }
    }
    const { data, error } = await this.supabase.from("study_sessions").update(patch).eq("id", sessionId).select().single();
    if (error) mapSupabaseError(error, "Não foi possível alterar a sessão.");
    return asSession(data);
  }

  async createTask(sessionId: string, taskId: StudyTaskId) {
    const session = await this.requireSession(sessionId);
    if (session.status !== "running") throw new RepositoryError("A sessão precisa estar em execução para iniciar uma tarefa.", 409, "session_not_running");
    if (await this.activeTask(sessionId)) throw new RepositoryError("Já existe uma tarefa ativa.", 409, "active_task_exists");
    const { count, error: countError } = await this.supabase.from("task_runs").select("id", { count: "exact", head: true }).eq("session_id", sessionId).eq("task_id", taskId);
    if (countError) mapSupabaseError(countError, "Não foi possível criar a tarefa.");
    const { data, error } = await this.supabase.from("task_runs").insert({ session_id: sessionId, task_id: taskId, attempt: (count ?? 0) + 1, status: "running", started_at: new Date().toISOString() }).select().single();
    if (error) mapSupabaseError(error, "Não foi possível criar a tarefa.");
    return asTask(data);
  }

  async updateTask(sessionId: string, taskId: StudyTaskId, action: "pause" | "resume" | "complete" | "cancel", reason?: string | null) {
    const task = await this.activeTask(sessionId);
    if (!task || task.taskId !== taskId) throw new RepositoryError("Não há uma tarefa ativa com esse identificador.", 409, "active_task_not_found");
    const timestamp = new Date().toISOString();
    const patch: Row = {};
    if (action === "pause") {
      if (task.status !== "running") throw new RepositoryError("A tarefa não está em execução.", 409, "invalid_task_transition");
      patch.status = "paused";
      patch.paused_at = timestamp;
    }
    if (action === "resume") {
      if (task.status !== "paused") throw new RepositoryError("A tarefa não está pausada.", 409, "invalid_task_transition");
      patch.status = "running";
      patch.paused_at = null;
      patch.accumulated_pause_ms = addPauseDuration(task.pausedAt, task.accumulatedPauseMs, timestamp);
    }
    if (action === "complete" || action === "cancel") {
      patch.status = action === "complete" ? "completed" : "cancelled";
      patch.ended_at = timestamp;
      patch.cancel_reason = action === "cancel" ? reason ?? null : null;
      if (task.status === "paused") {
        patch.accumulated_pause_ms = addPauseDuration(task.pausedAt, task.accumulatedPauseMs, timestamp);
        patch.paused_at = null;
      }
    }
    const { data, error } = await this.supabase.from("task_runs").update(patch).eq("id", task.id).select().single();
    if (error) mapSupabaseError(error, "Não foi possível alterar a tarefa.");
    return asTask(data);
  }

  async appendEvents(sessionId: string, events: readonly ParsedStudyEvent[]) {
    const session = await this.requireSession(sessionId);
    const task = await this.activeTask(sessionId);
    const acceptedEventIds: string[] = [];
    const duplicateEventIds: string[] = [];
    const rejected: string[] = [];
    for (const event of events) {
      if (event.sessionId !== sessionId) {
        rejected.push(event.eventId);
        continue;
      }
      const { data: existing, error: existingError } = await this.supabase.from("interaction_events").select("id").eq("session_id", sessionId).eq("client_instance_id", event.clientInstanceId).eq("sequence_no", event.sequenceNo).maybeSingle();
      if (existingError) mapSupabaseError(existingError, "Não foi possível consultar os eventos.");
      if (existing?.id) {
        duplicateEventIds.push(event.eventId);
        continue;
      }
      if (session.status === "ended") {
        const ended = session.endedAt ? Date.parse(session.endedAt) : 0;
        const produced = Date.parse(event.clientWallTimeIso);
        if (Date.now() - ended > 30_000 || !Number.isFinite(produced) || produced > ended) {
          rejected.push(event.eventId);
          continue;
        }
      }
      const { error } = await this.supabase.from("interaction_events").insert({
        id: event.eventId,
        session_id: sessionId,
        task_run_id: task?.id ?? null,
        client_instance_id: event.clientInstanceId,
        sequence_no: event.sequenceNo,
        schema_version: event.schemaVersion,
        kind: event.kind,
        client_monotonic_ms: event.clientMonotonicMs,
        client_wall_time: event.clientWallTimeIso,
        route: event.route,
        target_id: event.targetId ?? null,
        payload: event.payload,
      });
      if (error?.code === "23505") duplicateEventIds.push(event.eventId);
      else if (error) rejected.push(event.eventId);
      else acceptedEventIds.push(event.eventId);
    }
    return { acceptedEventIds, duplicateEventIds, rejected };
  }

  async appendPointerChunks(sessionId: string, chunks: readonly ParsedPointerChunk[]) {
    const session = await this.requireSession(sessionId);
    const task = await this.activeTask(sessionId);
    const acceptedChunkIds: string[] = [];
    const duplicateChunkIds: string[] = [];
    const rejected: string[] = [];
    for (const chunk of chunks) {
      if (chunk.sessionId !== sessionId) {
        rejected.push(chunk.chunkId);
        continue;
      }
      const { data: existing, error: existingError } = await this.supabase.from("pointer_chunks").select("id").eq("id", chunk.chunkId).maybeSingle();
      if (existingError) mapSupabaseError(existingError, "Não foi possível consultar os blocos do ponteiro.");
      if (existing?.id) {
        duplicateChunkIds.push(chunk.chunkId);
        continue;
      }
      if (session.status === "ended" && session.endedAt && Date.now() - Date.parse(session.endedAt) > 30_000) {
        rejected.push(chunk.chunkId);
        continue;
      }
      const { error } = await this.supabase.from("pointer_chunks").insert({ id: chunk.chunkId, session_id: sessionId, task_run_id: task?.id ?? null, client_instance_id: chunk.clientInstanceId, started_monotonic_ms: chunk.startedMonotonicMs, ended_monotonic_ms: chunk.endedMonotonicMs, route: chunk.route, samples: chunk.samples });
      if (error?.code === "23505") duplicateChunkIds.push(chunk.chunkId);
      else if (error) rejected.push(chunk.chunkId);
      else acceptedChunkIds.push(chunk.chunkId);
    }
    return { acceptedChunkIds, duplicateChunkIds, rejected };
  }

  async upsertPresence(sessionId: string, heartbeat: ParsedHeartbeat) {
    const session = await this.requireSession(sessionId);
    if (session.status === "ended") throw new RepositoryError("A sessão já foi encerrada.", 409, "session_ended");
    const row = { session_id: sessionId, client_instance_id: heartbeat.clientInstanceId, route: heartbeat.route, selected_bike_id: heartbeat.selectedBikeId ?? null, visibility: heartbeat.visibility, viewport_width: heartbeat.viewportWidth, viewport_height: heartbeat.viewportHeight, pending_event_count: heartbeat.pendingEventCount, pending_pointer_chunk_count: heartbeat.pendingPointerChunkCount, last_seen_at: new Date().toISOString() };
    const { data, error } = await this.supabase.from("participant_presence").upsert(row, { onConflict: "session_id,client_instance_id" }).select().single();
    if (error) mapSupabaseError(error, "Não foi possível atualizar a presença.");
    return asPresence(data);
  }

  async addAnnotation(sessionId: string, kind: string, note?: string | null) {
    await this.requireSession(sessionId);
    const task = await this.activeTask(sessionId);
    const { data, error } = await this.supabase.from("researcher_annotations").insert({ session_id: sessionId, task_run_id: task?.id ?? null, kind, note: note?.trim() ? note.trim().slice(0, 500) : null }).select().single();
    if (error) mapSupabaseError(error, "Não foi possível registrar a anotação.");
    return { id: data.id, sessionId: data.session_id, taskRunId: data.task_run_id, kind: data.kind, note: data.note, createdAt: data.created_at } satisfies ResearcherAnnotation;
  }

  private async finalizeClosingIfReady(session: StudySessionRecord) {
    if (session.status !== "closing" || !session.closingAt) return session;
    const elapsed = Date.now() - Date.parse(session.closingAt);
    const { data: presence, error: presenceError } = await this.supabase
      .from("participant_presence")
      .select("pending_event_count,pending_pointer_chunk_count,last_seen_at")
      .eq("session_id", session.id);
    if (presenceError) mapSupabaseError(presenceError, "Não foi possível consultar a presença.");
    const recent = (presence ?? []).filter((row) => isRecentPresence(String(row.last_seen_at)));
    const queuesEmpty = recent.length > 0 && recent.every(
      (row) => Number(row.pending_event_count ?? 0) === 0 && Number(row.pending_pointer_chunk_count ?? 0) === 0,
    );
    if ((elapsed < 5_000 || !queuesEmpty) && elapsed < 30_000) return session;

    const { data, error } = await this.supabase
      .from("study_sessions")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", session.id)
      .eq("status", "closing")
      .select()
      .maybeSingle();
    if (error) mapSupabaseError(error, "Não foi possível finalizar a sessão.");
    if (data) return asSession(data);
    return (await this.getSession(session.id)) ?? session;
  }

  async getControlState(sessionId: string): Promise<ControlState | null> {
    let session = await this.getSession(sessionId);
    if (!session) return null;
    session = await this.finalizeClosingIfReady(session);
    const task = await this.activeTask(sessionId);
    const { data: taskRows, error: taskError } = await this.supabase.from("task_runs").select("*").eq("session_id", sessionId).order("started_at", { ascending: true });
    if (taskError) mapSupabaseError(taskError, "Não foi possível consultar as tarefas.");
    const { data: eventRows, error: eventError } = await this.supabase.from("interaction_events").select("*").eq("session_id", sessionId).order("server_received_at", { ascending: false }).limit(2000);
    if (eventError) mapSupabaseError(eventError, "Não foi possível consultar os eventos.");
    const { data: pointerRows, error: pointerError } = await this.supabase.from("pointer_chunks").select("*").eq("session_id", sessionId).order("ended_monotonic_ms", { ascending: false }).limit(100);
    if (pointerError) mapSupabaseError(pointerError, "Não foi possível consultar o ponteiro.");
    const { data: presenceRows, error: presenceError } = await this.supabase.from("participant_presence").select("*").eq("session_id", sessionId);
    if (presenceError) mapSupabaseError(presenceError, "Não foi possível consultar a presença.");
    const { data: annotationRows, error: annotationError } = await this.supabase.from("researcher_annotations").select("kind").eq("session_id", sessionId);
    if (annotationError) mapSupabaseError(annotationError, "Não foi possível consultar as anotações.");
    const events = (eventRows ?? []).map(asEvent).reverse();
    const pointerChunks = (pointerRows ?? []).map(asPointer).reverse();
    const presence = (presenceRows ?? []).map(asPresence);
    const annotations = annotationRows ?? [];
    const taskRuns = (taskRows ?? []).map(asTask);
    const taskForTimer = task ?? taskRuns.at(-1) ?? null;
    const counters = deriveCounters({ events, pointerChunks, annotations, latestHeartbeatAt: presence.map((item) => item.lastSeenAt).sort().at(-1) ?? null, pendingEventCount: presence.reduce((sum, item) => sum + item.pendingEventCount, 0), pendingPointerChunkCount: presence.reduce((sum, item) => sum + item.pendingPointerChunkCount, 0), session: { ...session, endedAt: session.endedAt ?? session.closingAt }, task: taskForTimer });
    return {
      session,
      activeTask: task,
      taskRuns,
      timers: { sessionActiveMs: activeDurationMs(session.startedAt, session.accumulatedPauseMs, session.pausedAt, Date.now(), session.endedAt ?? session.closingAt), taskActiveMs: counters.taskActiveMs, interfaceActiveMs: counters.interfaceActiveMs },
      presence,
      counters,
      derivedMetrics: deriveStudyMetrics({
        events,
        pointerChunks,
        annotations,
        sessionStartedAt: session.startedAt,
        sessionStatus: session.status,
        pendingEventCount: counters.pendingEventCount,
        pendingPointerChunkCount: counters.pendingPointerChunkCount,
      }),
      evidence: getEvidenceProgress(events),
      seenTargetIds: seenTargetIds(events),
      recentEvents: events.slice(-20).reverse(),
      pointerSamples: pointerChunks.flatMap((chunk) => chunk.samples.map((sample) => ({ xNormalized: sample.xNormalized, yNormalized: sample.yNormalized, dtMs: sample.dtMs, route: chunk.route, targetId: sample.targetId }))).slice(-150),
      storageStatus: this.storageStatus,
      pendingFlushPossible: (session.status === "closing" || session.status === "ended") && presence.some((item) => item.pendingEventCount > 0 || item.pendingPointerChunkCount > 0),
    };
  }

  async getParticipantState(sessionId: string): Promise<ParticipantState> {
    const existingSession = await this.getSession(sessionId);
    const session = existingSession ? await this.finalizeClosingIfReady(existingSession) : null;
    return { exists: Boolean(session), status: session?.status ?? null, scenarioVersion: session?.scenarioVersion ?? null, telemetryEnabled: Boolean(session?.consentMetricsAt && session.status === "running"), serverTime: new Date().toISOString() };
  }
}
