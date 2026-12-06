import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ControlState, TaskRunRecord } from "@/lib/study/repository";

const sessionId = "00000000-0000-4000-8000-000000000001";

function controlState(activeTask: TaskRunRecord | null, recentEvents: ControlState["recentEvents"] = [], status: ControlState["session"]["status"] = "running"): ControlState {
  const taskRuns = activeTask ? [activeTask] : [];
  return {
    session: { id: sessionId, participantCode: "P01", scenarioVersion: "round-one-v1", appBuild: "test", status, consentMetricsAt: "2026-06-02T17:10:00.000Z", startedAt: "2026-06-02T17:10:00.000Z", pausedAt: null, accumulatedPauseMs: 0, closingAt: null, endedAt: null, createdAt: "2026-06-02T17:10:00.000Z" },
    activeTask,
    taskRuns,
    timers: { sessionActiveMs: 0, taskActiveMs: 0, interfaceActiveMs: 0 },
    presence: [],
    counters: { routesVisitedTotal: 0, distinctRoutes: 0, currentRoute: null, semanticClicks: 0, unclassifiedClicks: 0, bikesOpened: 0, searches: 0, filtersChanged: 0, markerSelections: 0, mapPans: 0, mapZooms: 0, logsOpened: 0, actionAttempts: 0, helpRequested: 0, helpOffered: 0, technicalInterruptions: 0, decisionsVerbalized: 0, completedWithoutHelp: 0, observerNotes: 0, clientErrors: 0, pointerSamples: 0, latestEventAt: null, latestEventAgeMs: null, latestTargetId: null, latestHeartbeatAt: null, pendingEventCount: 0, pendingPointerChunkCount: 0, interfaceActiveMs: 0, taskActiveMs: 0, sessionActiveMs: 0 },
    derivedMetrics: { pointer: { sampleCount: 0, distanceNormalized: 0, stationaryIntervalCount: 0, stationaryIntervalsMs: 0, returnCount: 0 }, interaction: { firstInteractionAt: null, firstInteractionRoute: null, firstInteractionTarget: null, timeToFirstInteractionMs: null, routeSequence: [], revisitedRoutes: [], evidenceTiming: [] }, annotations: { helpRequested: 0, helpOffered: 0, technicalInterruptions: 0, decisionsVerbalized: 0, completedWithoutHelp: 0, observerNotes: 0 }, unsentAtClose: 0 },
    evidence: { overviewVisited: false, mapVisited: false, pwxMarkerSelected: false, pwxDetailsVisited: false, batteryDisplayed: false, communicationDisplayed: false, logsVisited: false, communicationLossOpened: false },
    seenTargetIds: [],
    recentEvents,
    pointerSamples: [],
    storageStatus: "online",
    pendingFlushPossible: false,
  };
}

describe("ControlPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    window.localStorage.clear();
    window.localStorage.setItem("moveuff-control-session", sessionId);
  });

  it("refreshes the task cards after a rejected task transition", async () => {
    const runningT1: TaskRunRecord = { id: "00000000-0000-4000-8000-000000000002", sessionId, taskId: "T1", attempt: 1, status: "running", startedAt: "2026-06-02T17:10:00.000Z", pausedAt: null, accumulatedPauseMs: 0, endedAt: null, cancelReason: null };
    let controlReads = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string, options?: RequestInit) => {
      if (url.endsWith("/state")) {
        controlReads += 1;
        return Response.json(controlState(controlReads === 1 ? null : runningT1));
      }
      if (url.endsWith("/tasks") && options?.method === "POST") {
        return Response.json({ error: "active_task_exists", message: "Já existe uma tarefa ativa." }, { status: 409 });
      }
      throw new Error(`Requisição inesperada: ${url}`);
    }));
    const { default: ControlPage } = await import("@/app/controle/page");
    render(<ControlPage />);

    await screen.findAllByText("não iniciada");
    fireEvent.click(screen.getAllByRole("button", { name: "Iniciar" })[1]);

    await waitFor(() => expect(screen.getByText("Já existe uma tarefa ativa.")).toBeTruthy());
    expect(screen.getByText("em andamento")).toBeTruthy();
  });

  it("offers Part B with the same code once Part A has ended", async () => {
    const created: unknown[] = [];
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn(async () => undefined) } });
    vi.stubGlobal("fetch", vi.fn(async (url: string, options?: RequestInit) => {
      if (url.endsWith("/state")) return Response.json(controlState(null, [], "ended"));
      if (url === "/api/study/control/sessions" && options?.method === "POST") {
        created.push(JSON.parse(String(options.body)));
        return Response.json({ session: { id: "00000000-0000-4000-8000-000000000009" } }, { status: 201 });
      }
      throw new Error(`Requisição inesperada: ${url}`);
    }));
    const { default: ControlPage } = await import("@/app/controle/page");
    render(<ControlPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Criar Parte B e copiar link" }));

    await waitFor(() => expect(created).toEqual([{ participantCode: "P01", scenarioVersion: "fleet-demo", consentConfirmed: true }]));
  });

  it("shows received unclassified clicks instead of hiding them", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(controlState(null, [{
      eventId: "00000000-0000-4000-8000-000000000003",
      schemaVersion: 1,
      sessionId,
      clientInstanceId: "00000000-0000-4000-8000-000000000004",
      sequenceNo: 1,
      kind: "unclassified_click",
      clientMonotonicMs: 0,
      clientWallTimeIso: "2026-06-02T17:10:00.000Z",
      route: "/dashboard",
      payload: { source: "document" },
      taskRunId: null,
      serverReceivedAt: "2026-06-02T17:10:00.000Z",
    }]))));
    const { default: ControlPage } = await import("@/app/controle/page");
    render(<ControlPage />);

    expect(await screen.findByText("unclassified_click")).toBeTruthy();
  });
});
