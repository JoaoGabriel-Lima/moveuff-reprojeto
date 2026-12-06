import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { InMemoryStudyAdapter } from "@/lib/study/repository";

const id = () => crypto.randomUUID();

function event(sessionId: string, sequenceNo = 1) {
  return {
    eventId: id(),
    schemaVersion: 1 as const,
    sessionId,
    clientInstanceId: id(),
    sequenceNo,
    kind: "semantic_click" as const,
    clientMonotonicMs: sequenceNo * 100,
    clientWallTimeIso: new Date().toISOString(),
    route: "/dashboard",
    targetId: "bike-card-PWX2390",
    payload: { source: "test" },
  };
}

describe("InMemoryStudyAdapter", () => {
  let repository: InMemoryStudyAdapter;

  beforeEach(() => {
    repository = new InMemoryStudyAdapter();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates one active consented session and rejects a second one", async () => {
    const first = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });
    expect(first.status).toBe("running");
    await expect(repository.createSession({ participantCode: "P02", scenarioVersion: "round-one-v1", consentConfirmed: true })).rejects.toMatchObject({ statusCode: 409 });
  });

  it("keeps one active task and attaches events to the server task", async () => {
    const session = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });
    const task = await repository.createTask(session.id, "T1");
    await expect(repository.createTask(session.id, "T2")).rejects.toMatchObject({ statusCode: 409 });
    const result = await repository.appendEvents(session.id, [event(session.id)]);
    expect(result.acceptedEventIds).toHaveLength(1);
    expect((await repository.getControlState(session.id))?.recentEvents[0].taskRunId).toBe(task.id);
  });

  it("keeps received unclassified clicks visible to the interviewer", async () => {
    const session = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });
    const unclassifiedClick = { ...event(session.id), kind: "unclassified_click" as const, targetId: undefined };

    await repository.appendEvents(session.id, [unclassifiedClick]);

    expect((await repository.getControlState(session.id))?.recentEvents).toEqual([
      expect.objectContaining({ eventId: unclassifiedClick.eventId, kind: "unclassified_click" }),
    ]);
  });

  it("is idempotent by session, client and sequence", async () => {
    const session = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });
    const first = event(session.id);
    const duplicate = { ...first, eventId: id() };
    expect((await repository.appendEvents(session.id, [first])).acceptedEventIds).toHaveLength(1);
    expect((await repository.appendEvents(session.id, [duplicate])).duplicateEventIds).toHaveLength(1);
  });

  it("pauses the session and task without resuming the task automatically", async () => {
    const session = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });
    await repository.createTask(session.id, "T1");
    await repository.updateSession(session.id, "pause");
    expect((await repository.getControlState(session.id))?.session.status).toBe("paused");
    expect((await repository.getControlState(session.id))?.activeTask?.status).toBe("paused");
    await repository.updateSession(session.id, "resume");
    expect((await repository.getControlState(session.id))?.session.status).toBe("running");
    expect((await repository.getControlState(session.id))?.activeTask?.status).toBe("paused");
  });

  it("does not close a session while an interview task is still active", async () => {
    const session = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });
    await repository.createTask(session.id, "T1");

    await expect(repository.updateSession(session.id, "end")).rejects.toMatchObject({
      statusCode: 409,
      code: "active_task_exists",
    });

    const control = await repository.getControlState(session.id);
    expect(control?.session.status).toBe("running");
    expect(control?.activeTask?.status).toBe("running");
  });

  it("finalizes a closing session when the participant checks its own state", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-02T17:10:00.000Z"));
    const session = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });
    await repository.updateSession(session.id, "end");

    vi.advanceTimersByTime(30_000);

    await expect(repository.getParticipantState(session.id)).resolves.toMatchObject({
      status: "ended",
      telemetryEnabled: false,
    });
  });

  it("recovers an abandoned closing session before starting the next participant", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-02T17:10:00.000Z"));
    const first = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });
    await repository.updateSession(first.id, "end");

    vi.advanceTimersByTime(30_000);

    await expect(repository.createSession({ participantCode: "P02", scenarioVersion: "round-one-v1", consentConfirmed: true })).resolves.toMatchObject({
      participantCode: "P02",
      status: "running",
    });
  });

  it("freezes the session timer as soon as ending is requested", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-02T17:10:00.000Z"));
    const session = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });

    vi.advanceTimersByTime(10_000);
    await repository.updateSession(session.id, "end");
    vi.advanceTimersByTime(20_000);

    expect((await repository.getControlState(session.id))?.timers.sessionActiveMs).toBe(10_000);
  });

  it("freezes the session timer while the interviewer pauses it", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-02T17:10:00.000Z"));
    const session = await repository.createSession({ participantCode: "P01", scenarioVersion: "round-one-v1", consentConfirmed: true });

    vi.advanceTimersByTime(10_000);
    await repository.updateSession(session.id, "pause");
    vi.advanceTimersByTime(20_000);

    expect((await repository.getControlState(session.id))?.timers.sessionActiveMs).toBe(10_000);
  });
});
