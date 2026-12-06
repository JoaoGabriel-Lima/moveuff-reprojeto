import { describe, expect, it } from "vitest";
import { routeTargetFor } from "@/lib/moveuff/routes";
import { getEvidenceProgress } from "@/lib/study/metrics";
import type { StudyEventEnvelope } from "@/lib/study/event-schema";

const ev = (kind: StudyEventEnvelope["kind"], targetId: string): StudyEventEnvelope =>
  ({
    eventId: crypto.randomUUID(),
    schemaVersion: 1,
    sessionId: crypto.randomUUID(),
    clientInstanceId: crypto.randomUUID(),
    sequenceNo: 1,
    kind,
    clientMonotonicMs: 1,
    clientWallTimeIso: "2026-06-02T17:10:00.000Z",
    route: "/operacao",
    targetId,
    payload: {},
  }) as StudyEventEnvelope;

describe("compatibilidade da telemetria com a versão antiga", () => {
  it("a Operação conta como visão geral e mapa, e emite os mesmos alvos de evidência", () => {
    const progress = getEvidenceProgress([
      ev("route_viewed", "route-operation"),
      ev("map_marker_selected", "map-marker-PWX2390"),
      ev("bike_opened", "bike-card-PWX2390"),
      ev("semantic_click", "detail-battery"),
      ev("semantic_click", "detail-communication"),
      ev("route_viewed", "route-logs"),
    ]);
    expect(progress).toMatchObject({
      overviewVisited: true,
      mapVisited: true,
      pwxMarkerSelected: true,
      pwxDetailsVisited: true,
      batteryDisplayed: true,
      communicationDisplayed: true,
      logsVisited: true,
    });
  });

  it("as telas antigas continuam contando como antes", () => {
    const progress = getEvidenceProgress([ev("route_viewed", "route-overview")]);
    expect(progress.overviewVisited).toBe(true);
    expect(progress.mapVisited).toBe(false);
  });

  it("mapeia cada rota nova para um alvo estável", () => {
    expect(routeTargetFor("/operacao")).toBe("route-operation");
    expect(routeTargetFor("/bicicleta/PWX2390")).toBe("route-bike-PWX2390");
    expect(routeTargetFor("/estacoes")).toBe("route-stations");
    expect(routeTargetFor("/registro")).toBe("route-logs");
    expect(routeTargetFor("/dashboard")).toBe("route-overview");
    expect(routeTargetFor("/nao-existe")).toBeUndefined();
  });
});
