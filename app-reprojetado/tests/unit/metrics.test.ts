import { describe, expect, it } from "vitest";
import { deriveCounters, derivePointerMetrics, deriveStudyMetrics, getEvidenceProgress } from "@/lib/study/metrics";
import type { StudyEventEnvelope } from "@/lib/study/event-schema";

let sequence = 0;
const base = (kind: StudyEventEnvelope["kind"], targetId?: string, at = "2026-06-02T17:10:00.000Z"): StudyEventEnvelope => ({
  eventId: crypto.randomUUID(), schemaVersion: 1, sessionId: crypto.randomUUID(), clientInstanceId: crypto.randomUUID(), sequenceNo: sequence++, kind, clientMonotonicMs: 10, clientWallTimeIso: at, route: "/mapa", targetId, payload: {},
});

describe("derived interview metrics", () => {
  it("reports evidence without inferring correctness", () => {
    const events = [
      base("route_viewed", "route-overview"), base("route_viewed", "route-map"), base("map_marker_selected", "map-marker-PWX2390"), base("bike_opened", "bike-card-PWX2390"), base("semantic_click", "detail-battery"), base("semantic_click", "detail-communication"), base("route_viewed", "route-logs"), base("log_event_opened", "logs-event-communication-loss"),
    ];
    expect(getEvidenceProgress(events)).toEqual({ overviewVisited: true, mapVisited: true, pwxMarkerSelected: true, pwxDetailsVisited: true, batteryDisplayed: true, communicationDisplayed: true, logsVisited: true, communicationLossOpened: true });
  });

  it("counts observed actions and pointer samples", () => {
    const events = [base("route_viewed", "route-overview"), base("semantic_click"), base("unclassified_click"), base("map_pan_completed"), base("client_error")];
    const counters = deriveCounters({ events, pointerChunks: [{ chunkId: crypto.randomUUID(), sessionId: crypto.randomUUID(), clientInstanceId: crypto.randomUUID(), startedMonotonicMs: 0, endedMonotonicMs: 10, route: "/mapa", samples: [{ dtMs: 0, xNormalized: .2, yNormalized: .3, scrollX: 0, scrollY: 0, viewportWidth: 100, viewportHeight: 100 }] }] });
    expect(counters.routesVisitedTotal).toBe(1);
    expect(counters.semanticClicks).toBe(1);
    expect(counters.unclassifiedClicks).toBe(1);
    expect(counters.pointerSamples).toBe(1);
    expect(counters.clientErrors).toBe(1);
  });

  it("does not double count a visibility interval and reports event age", () => {
    const events = [
      { ...base("visibility_changed", undefined, "2026-06-02T17:10:00.000Z"), payload: { visibility: "visible" } },
      { ...base("visibility_changed", undefined, "2026-06-02T17:10:02.000Z"), payload: { visibility: "hidden", visibleDurationMs: 2_000 } },
    ];
    const counters = deriveCounters({ events, pointerChunks: [], now: Date.parse("2026-06-02T17:10:03.000Z") });
    expect(counters.interfaceActiveMs).toBe(2_000);
    expect(counters.latestEventAgeMs).toBe(1_000);
  });

  it("uses the session start for first-interaction latency and records pending close data", () => {
    const sessionStartedAt = "2026-06-02T17:10:00.000Z";
    const events = [base("semantic_click", "bike-card-PWX2390", "2026-06-02T17:10:03.500Z")];
    const derived = deriveStudyMetrics({
      events,
      pointerChunks: [],
      sessionStartedAt,
      sessionStatus: "ended",
      pendingEventCount: 2,
      pendingPointerChunkCount: 1,
    });
    expect(derived.interaction.timeToFirstInteractionMs).toBe(3_500);
    expect(derived.unsentAtClose).toBe(3);
  });

  it("exports pointer, route and annotation metrics without quality judgments", () => {
    const events = [
      base("route_viewed", "route-overview"),
      base("semantic_click", "bike-card-PWX2390"),
      base("route_viewed", "route-map"),
      base("route_viewed", "route-overview"),
      base("map_marker_selected", "map-marker-PWX2390"),
    ];
    const pointerChunks = [{
      chunkId: crypto.randomUUID(),
      sessionId: crypto.randomUUID(),
      clientInstanceId: crypto.randomUUID(),
      startedMonotonicMs: 0,
      endedMonotonicMs: 2_000,
      route: "/mapa",
      samples: [
        { dtMs: 0, xNormalized: 0.1, yNormalized: 0.1, scrollX: 0, scrollY: 0, viewportWidth: 100, viewportHeight: 100 },
        { dtMs: 1_500, xNormalized: 0.1, yNormalized: 0.1, scrollX: 0, scrollY: 0, viewportWidth: 100, viewportHeight: 100 },
        { dtMs: 500, xNormalized: 0.8, yNormalized: 0.8, scrollX: 0, scrollY: 0, viewportWidth: 100, viewportHeight: 100 },
      ],
    }];
    const derived = deriveStudyMetrics({ events, pointerChunks, annotations: [{ kind: "help_requested" }, { kind: "technical_interruption" }] });
    expect(derivePointerMetrics(pointerChunks)).toMatchObject({ sampleCount: 3, stationaryIntervalCount: 1, stationaryIntervalsMs: 1_500 });
    expect(derived.interaction.revisitedRoutes).toEqual(["/mapa"]);
    expect(derived.annotations).toMatchObject({ helpRequested: 1, technicalInterruptions: 1 });
  });
});
