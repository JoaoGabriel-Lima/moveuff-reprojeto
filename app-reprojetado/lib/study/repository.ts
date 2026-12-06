import type {
  ParsedHeartbeat,
  ParsedPointerChunk,
  ParsedStudyEvent,
  PointerSample,
  PointerChunk,
  StudyEventEnvelope,
} from "./event-schema";
import type { ScenarioVersion, SessionStatus, StudyTaskId, TaskRunStatus } from "./domain";
import {
  deriveCounters,
  deriveStudyMetrics,
  getEvidenceProgress,
  type DerivedStudyMetrics,
  type EvidenceProgress,
  type LiveCounters,
} from "./metrics";
import { activeDurationMs, addPauseDuration } from "./server-clock";

export type StorageStatus = "online" | "instável" | "indisponível";

export interface StudySessionRecord {
  id: string;
  participantCode: string;
  scenarioVersion: ScenarioVersion;
  appBuild: string;
  status: SessionStatus;
  consentMetricsAt: string;
  startedAt: string;
  pausedAt: string | null;
  accumulatedPauseMs: number;
  closingAt: string | null;
  endedAt: string | null;
  createdAt: string;
}

export interface TaskRunRecord {
  id: string;
  sessionId: string;
  taskId: StudyTaskId;
  attempt: number;
  status: TaskRunStatus;
  startedAt: string;
  pausedAt: string | null;
  accumulatedPauseMs: number;
  endedAt: string | null;
  cancelReason: string | null;
}

export interface PresenceRecord {
  sessionId: string;
  clientInstanceId: string;
  route: string;
  selectedBikeId: string | null;
  visibility: "visible" | "hidden";
  viewportWidth: number;
  viewportHeight: number;
  pendingEventCount: number;
  pendingPointerChunkCount: number;
  lastSeenAt: string;
}

export interface StoredStudyEvent extends StudyEventEnvelope {
  taskRunId: string | null;
  serverReceivedAt: string;
}

export interface StoredPointerChunk extends PointerChunk {
  taskRunId: string | null;
  serverReceivedAt: string;
}

export interface ResearcherAnnotation {
  id: string;
  sessionId: string;
  taskRunId: string | null;
  kind: string;
  note: string | null;
  createdAt: string;
}

export interface ControlState {
  session: StudySessionRecord;
  activeTask: TaskRunRecord | null;
  taskRuns: TaskRunRecord[];
  timers: {
    sessionActiveMs: number;
    taskActiveMs: number;
    interfaceActiveMs: number;
  };
  presence: PresenceRecord[];
  counters: LiveCounters;
  derivedMetrics: DerivedStudyMetrics;
  evidence: EvidenceProgress;
  seenTargetIds: string[];
  recentEvents: StoredStudyEvent[];
  pointerSamples: Array<{
    xNormalized: number;
    yNormalized: number;
    dtMs: number;
    route: string;
    targetId?: string;
  }>;
  storageStatus: StorageStatus;
  pendingFlushPossible: boolean;
}

export interface ParticipantState {
  exists: boolean;
  status: SessionStatus | null;
  scenarioVersion: ScenarioVersion | null;
  telemetryEnabled: boolean;
  serverTime: string;
}

export interface CreateSessionInput {
  participantCode: string;
  scenarioVersion: ScenarioVersion;
  consentConfirmed: true;
}

export type SessionAction = "pause" | "resume" | "end";
export type TaskAction = "pause" | "resume" | "complete" | "cancel";

export class RepositoryError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 400 | 404 | 409 | 503 = 400,
    public readonly code = "repository_error",
  ) {
    super(message);
    this.name = "RepositoryError";
  }
}

export function isRecentPresence(lastSeenAt: string, now = Date.now()) {
  return now - Date.parse(lastSeenAt) <= 10_000;
}

export function seenTargetIds(events: readonly { targetId?: string | null }[]) {
  return Array.from(new Set(events.flatMap((event) => (event.targetId ? [event.targetId] : []))));
}

export const participantPath = (sessionId: string) => `/entrar?studySession=${sessionId}`;

export interface StudyRepository {
  readonly storageStatus: StorageStatus;
  createSession(input: CreateSessionInput): Promise<StudySessionRecord>;
  getSession(sessionId: string): Promise<StudySessionRecord | null>;
  updateSession(sessionId: string, action: SessionAction): Promise<StudySessionRecord>;
  createTask(sessionId: string, taskId: StudyTaskId): Promise<TaskRunRecord>;
  updateTask(
    sessionId: string,
    taskId: StudyTaskId,
    action: Exclude<TaskAction, "cancel"> | "cancel",
    reason?: string | null,
  ): Promise<TaskRunRecord>;
  appendEvents(
    sessionId: string,
    events: readonly ParsedStudyEvent[],
  ): Promise<{ acceptedEventIds: string[]; duplicateEventIds: string[]; rejected: string[] }>;
  appendPointerChunks(
    sessionId: string,
    chunks: readonly ParsedPointerChunk[],
  ): Promise<{ acceptedChunkIds: string[]; duplicateChunkIds: string[]; rejected: string[] }>;
  upsertPresence(sessionId: string, heartbeat: ParsedHeartbeat): Promise<PresenceRecord>;
  addAnnotation(
    sessionId: string,
    kind: string,
    note?: string | null,
  ): Promise<ResearcherAnnotation>;
  getControlState(sessionId: string): Promise<ControlState | null>;
  getParticipantState(sessionId: string): Promise<ParticipantState>;
}

function uuid() {
  return crypto.randomUUID();
}

function nowIso() {
  return new Date().toISOString();
}

function isActiveSession(status: SessionStatus) {
  return status === "running" || status === "paused" || status === "closing";
}

function isActiveTask(status: TaskRunStatus) {
  return status === "running" || status === "paused";
}

export class InMemoryStudyAdapter implements StudyRepository {
  readonly storageStatus: StorageStatus = "instável";
  private readonly sessions = new Map<string, StudySessionRecord>();
  private readonly tasks = new Map<string, TaskRunRecord>();
  private readonly events = new Map<string, StoredStudyEvent>();
  private readonly eventSequences = new Set<string>();
  private readonly pointerChunks = new Map<string, StoredPointerChunk>();
  private readonly presence = new Map<string, PresenceRecord>();
  private readonly annotations = new Map<string, ResearcherAnnotation>();

  reset() {
    this.sessions.clear();
    this.tasks.clear();
    this.events.clear();
    this.eventSequences.clear();
    this.pointerChunks.clear();
    this.presence.clear();
    this.annotations.clear();
  }

  async createSession(input: CreateSessionInput) {
    if (!input.consentConfirmed) {
      throw new RepositoryError("Consentimento não confirmado.", 400, "consent_required");
    }
    for (const session of this.sessions.values()) this.finalizeClosingIfReady(session);
    if (Array.from(this.sessions.values()).some((session) => isActiveSession(session.status))) {
      throw new RepositoryError("Já existe uma sessão ativa.", 409, "active_session_exists");
    }
    const createdAt = nowIso();
    const session: StudySessionRecord = {
      id: uuid(),
      participantCode: input.participantCode.toUpperCase(),
      scenarioVersion: input.scenarioVersion,
      appBuild: process.env.NEXT_PUBLIC_STUDY_BUILD || "dev-local",
      status: "running",
      consentMetricsAt: createdAt,
      startedAt: createdAt,
      pausedAt: null,
      accumulatedPauseMs: 0,
      closingAt: null,
      endedAt: null,
      createdAt,
    };
    this.sessions.set(session.id, session);
    return { ...session };
  }

  async getSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    return session ? { ...session } : null;
  }

  private requireSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new RepositoryError("Sessão não encontrada.", 404, "session_not_found");
    return session;
  }

  async updateSession(sessionId: string, action: SessionAction) {
    const session = this.requireSession(sessionId);
    const timestamp = nowIso();

    if (action === "pause") {
      if (session.status !== "running") {
        throw new RepositoryError("A sessão não está em execução.", 409, "invalid_session_transition");
      }
      session.status = "paused";
      session.pausedAt = timestamp;
      const activeTask = this.findActiveTask(sessionId);
      if (activeTask?.status === "running") {
        activeTask.status = "paused";
        activeTask.pausedAt = timestamp;
      }
    }

    if (action === "resume") {
      if (session.status !== "paused") {
        throw new RepositoryError("A sessão não está pausada.", 409, "invalid_session_transition");
      }
      session.accumulatedPauseMs = addPauseDuration(
        session.pausedAt,
        session.accumulatedPauseMs,
        timestamp,
      );
      session.pausedAt = null;
      session.status = "running";
    }

    if (action === "end") {
      if (!isActiveSession(session.status)) {
        throw new RepositoryError("A sessão já foi encerrada.", 409, "invalid_session_transition");
      }
      if (this.findActiveTask(sessionId)) {
        throw new RepositoryError("Conclua ou cancele a tarefa ativa antes de encerrar a sessão.", 409, "active_task_exists");
      }
      if (session.status === "paused") {
        session.accumulatedPauseMs = addPauseDuration(
          session.pausedAt,
          session.accumulatedPauseMs,
          timestamp,
        );
        session.pausedAt = null;
      }
      session.status = "closing";
      session.closingAt = timestamp;
    }

    return { ...session };
  }

  private findActiveTask(sessionId: string) {
    return Array.from(this.tasks.values()).find(
      (task) => task.sessionId === sessionId && isActiveTask(task.status),
    );
  }

  async createTask(sessionId: string, taskId: StudyTaskId) {
    const session = this.requireSession(sessionId);
    if (session.status !== "running") {
      throw new RepositoryError("A sessão precisa estar em execução para iniciar uma tarefa.", 409, "session_not_running");
    }
    if (this.findActiveTask(sessionId)) {
      throw new RepositoryError("Já existe uma tarefa ativa.", 409, "active_task_exists");
    }
    const attempt =
      Array.from(this.tasks.values()).filter(
        (task) => task.sessionId === sessionId && task.taskId === taskId,
      ).length + 1;
    const task: TaskRunRecord = {
      id: uuid(),
      sessionId,
      taskId,
      attempt,
      status: "running",
      startedAt: nowIso(),
      pausedAt: null,
      accumulatedPauseMs: 0,
      endedAt: null,
      cancelReason: null,
    };
    this.tasks.set(task.id, task);
    return { ...task };
  }

  async updateTask(sessionId: string, taskId: StudyTaskId, action: TaskAction, reason?: string | null) {
    const session = this.requireSession(sessionId);
    const task = this.findActiveTask(sessionId);
    if (!task || task.taskId !== taskId) {
      throw new RepositoryError("Não há uma tarefa ativa com esse identificador.", 409, "active_task_not_found");
    }
    const timestamp = nowIso();

    if (action === "pause") {
      if (task.status !== "running") throw new RepositoryError("A tarefa não está em execução.", 409, "invalid_task_transition");
      task.status = "paused";
      task.pausedAt = timestamp;
    }
    if (action === "resume") {
      if (task.status !== "paused" || session.status !== "running") {
        throw new RepositoryError("A tarefa não pode ser retomada agora.", 409, "invalid_task_transition");
      }
      task.accumulatedPauseMs = addPauseDuration(task.pausedAt, task.accumulatedPauseMs, timestamp);
      task.pausedAt = null;
      task.status = "running";
    }
    if (action === "complete" || action === "cancel") {
      if (task.status !== "running" && task.status !== "paused") {
        throw new RepositoryError("A tarefa já foi finalizada.", 409, "invalid_task_transition");
      }
      if (task.status === "paused") {
        task.accumulatedPauseMs = addPauseDuration(task.pausedAt, task.accumulatedPauseMs, timestamp);
        task.pausedAt = null;
      }
      task.status = action === "complete" ? "completed" : "cancelled";
      task.cancelReason = action === "cancel" ? reason ?? null : null;
      task.endedAt = timestamp;
    }
    return { ...task };
  }

  async appendEvents(sessionId: string, events: readonly ParsedStudyEvent[]) {
    const session = this.requireSession(sessionId);
    if (!session.consentMetricsAt) throw new RepositoryError("Telemetria não autorizada.", 400, "consent_required");
    const acceptedEventIds: string[] = [];
    const duplicateEventIds: string[] = [];
    const rejected: string[] = [];
    const activeTask = this.findActiveTask(sessionId);
    const now = Date.now();

    for (const event of events) {
      if (event.sessionId !== sessionId) {
        rejected.push(event.eventId);
        continue;
      }
      const sequenceKey = `${sessionId}:${event.clientInstanceId}:${event.sequenceNo}`;
      if (this.eventSequences.has(sequenceKey) || this.events.has(event.eventId)) {
        duplicateEventIds.push(event.eventId);
        continue;
      }
      if (!this.canAcceptDelayed(session, event.clientWallTimeIso, now)) {
        rejected.push(event.eventId);
        continue;
      }
      this.eventSequences.add(sequenceKey);
      this.events.set(event.eventId, {
        ...event,
        taskRunId: activeTask?.id ?? null,
        serverReceivedAt: nowIso(),
      });
      acceptedEventIds.push(event.eventId);
    }
    return { acceptedEventIds, duplicateEventIds, rejected };
  }

  async appendPointerChunks(sessionId: string, chunks: readonly ParsedPointerChunk[]) {
    const session = this.requireSession(sessionId);
    const acceptedChunkIds: string[] = [];
    const duplicateChunkIds: string[] = [];
    const rejected: string[] = [];
    const activeTask = this.findActiveTask(sessionId);
    const now = Date.now();
    for (const chunk of chunks) {
      if (chunk.sessionId !== sessionId) {
        rejected.push(chunk.chunkId);
        continue;
      }
      if (this.pointerChunks.has(chunk.chunkId)) {
        duplicateChunkIds.push(chunk.chunkId);
        continue;
      }
      if (session.status === "ended" && session.endedAt && now - Date.parse(session.endedAt) > 30_000) {
        rejected.push(chunk.chunkId);
        continue;
      }
      this.pointerChunks.set(chunk.chunkId, {
        ...chunk,
        taskRunId: activeTask?.id ?? null,
        serverReceivedAt: nowIso(),
      });
      acceptedChunkIds.push(chunk.chunkId);
    }
    return { acceptedChunkIds, duplicateChunkIds, rejected };
  }

  private canAcceptDelayed(session: StudySessionRecord, producedAtIso: string, now: number) {
    if (session.status !== "ended") return true;
    const endedAt = session.endedAt ? Date.parse(session.endedAt) : Number.POSITIVE_INFINITY;
    const producedAt = Date.parse(producedAtIso);
    return now - endedAt <= 30_000 && Number.isFinite(producedAt) && producedAt <= endedAt;
  }

  async upsertPresence(sessionId: string, heartbeat: ParsedHeartbeat) {
    const session = this.requireSession(sessionId);
    if (session.status === "ended") throw new RepositoryError("A sessão já foi encerrada.", 409, "session_ended");
    const record: PresenceRecord = {
      sessionId,
      clientInstanceId: heartbeat.clientInstanceId,
      route: heartbeat.route,
      selectedBikeId: heartbeat.selectedBikeId ?? null,
      visibility: heartbeat.visibility,
      viewportWidth: heartbeat.viewportWidth,
      viewportHeight: heartbeat.viewportHeight,
      pendingEventCount: heartbeat.pendingEventCount,
      pendingPointerChunkCount: heartbeat.pendingPointerChunkCount,
      lastSeenAt: nowIso(),
    };
    this.presence.set(`${sessionId}:${heartbeat.clientInstanceId}`, record);
    return { ...record };
  }

  async addAnnotation(sessionId: string, kind: string, note?: string | null) {
    this.requireSession(sessionId);
    const task = this.findActiveTask(sessionId);
    const annotation: ResearcherAnnotation = {
      id: uuid(),
      sessionId,
      taskRunId: task?.id ?? null,
      kind,
      note: note?.trim() ? note.trim().slice(0, 500) : null,
      createdAt: nowIso(),
    };
    this.annotations.set(annotation.id, annotation);
    return { ...annotation };
  }

  async getControlState(sessionId: string): Promise<ControlState | null> {
    const session = this.sessions.get(sessionId);
    if (!session) return null;
    this.finalizeClosingIfReady(session);
    const events = Array.from(this.events.values())
      .filter((event) => event.sessionId === sessionId)
      .sort((a, b) => Date.parse(a.serverReceivedAt) - Date.parse(b.serverReceivedAt));
    const pointerChunks = Array.from(this.pointerChunks.values())
      .filter((chunk) => chunk.sessionId === sessionId)
      .sort((a, b) => a.endedMonotonicMs - b.endedMonotonicMs);
    const presence = Array.from(this.presence.values()).filter((item) => item.sessionId === sessionId);
    const annotations = Array.from(this.annotations.values()).filter((item) => item.sessionId === sessionId);
    const activeTask = this.findActiveTask(sessionId) ?? null;
    const taskRuns = Array.from(this.tasks.values())
      .filter((task) => task.sessionId === sessionId)
      .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
    const taskForTimer = activeTask ?? taskRuns.at(-1) ?? null;
    const counters = deriveCounters({
      events,
      pointerChunks,
      latestHeartbeatAt: presence
        .map((item) => item.lastSeenAt)
        .sort()
        .at(-1) ?? null,
      pendingEventCount: presence.reduce((sum, item) => sum + item.pendingEventCount, 0),
      pendingPointerChunkCount: presence.reduce((sum, item) => sum + item.pendingPointerChunkCount, 0),
      annotations,
      session: { ...session, endedAt: session.endedAt ?? session.closingAt },
      task: taskForTimer,
    });
    const allPointerSamples = pointerChunks.flatMap((chunk) =>
      chunk.samples.map((sample: PointerSample) => ({
        xNormalized: sample.xNormalized,
        yNormalized: sample.yNormalized,
        dtMs: sample.dtMs,
        route: chunk.route,
        targetId: sample.targetId,
      })),
    );
    return {
      session: { ...session },
      activeTask: activeTask ? { ...activeTask } : null,
      taskRuns: taskRuns.map((task) => ({ ...task })),
      timers: {
        sessionActiveMs: counters.sessionActiveMs,
        taskActiveMs: counters.taskActiveMs,
        interfaceActiveMs: counters.interfaceActiveMs,
      },
      presence: presence.map((item) => ({ ...item })),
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
      pointerSamples: allPointerSamples.slice(-150),
      storageStatus: this.storageStatus,
      pendingFlushPossible: session.status === "closing" || session.status === "ended"
        ? presence.some((item) => item.pendingEventCount > 0 || item.pendingPointerChunkCount > 0)
        : false,
    };
  }

  private finalizeClosingIfReady(session: StudySessionRecord) {
    if (session.status !== "closing" || !session.closingAt) return;
    const elapsed = Date.now() - Date.parse(session.closingAt);
    const sessionPresence = Array.from(this.presence.values()).filter(
      (item) => item.sessionId === session.id && isRecentPresence(item.lastSeenAt),
    );
    const queuesEmpty = sessionPresence.length > 0 && sessionPresence.every(
      (item) => item.pendingEventCount === 0 && item.pendingPointerChunkCount === 0,
    );
    if ((elapsed >= 5_000 && queuesEmpty) || elapsed >= 30_000) {
      session.status = "ended";
      session.endedAt = nowIso();
    }
  }

  async getParticipantState(sessionId: string): Promise<ParticipantState> {
    const session = this.sessions.get(sessionId);
    if (session) this.finalizeClosingIfReady(session);
    return {
      exists: Boolean(session),
      status: session?.status ?? null,
      scenarioVersion: session?.scenarioVersion ?? null,
      telemetryEnabled: Boolean(session?.consentMetricsAt && session.status === "running"),
      serverTime: nowIso(),
    };
  }
}

type StudyGlobal = typeof globalThis & {
  __moveuffStudyMemoryAdapter?: InMemoryStudyAdapter;
};

export const memoryStudyRepository =
  (globalThis as StudyGlobal).__moveuffStudyMemoryAdapter ??
  new InMemoryStudyAdapter();

(globalThis as StudyGlobal).__moveuffStudyMemoryAdapter = memoryStudyRepository;

let configuredRepository: StudyRepository | null = null;

export async function getStudyRepository(): Promise<StudyRepository> {
  if (configuredRepository) return configuredRepository;
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { SupabaseStudyAdapter } = await import("./adapters/supabase-study-adapter");
    configuredRepository = new SupabaseStudyAdapter();
  } else if (process.env.NODE_ENV === "production") {
    throw new RepositoryError("Armazenamento do estudo não configurado.", 503, "storage_unavailable");
  } else {
    configuredRepository = memoryStudyRepository;
  }
  return configuredRepository;
}

export function resetStudyRepositoryForTests() {
  configuredRepository = null;
  memoryStudyRepository.reset();
}
