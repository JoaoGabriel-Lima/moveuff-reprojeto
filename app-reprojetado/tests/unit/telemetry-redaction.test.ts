import { describe, expect, it } from "vitest";
import { redactTelemetryPayload, redactEventTarget } from "@/lib/study/telemetry-redaction";
import { parseEventItems, parsePointerItems } from "@/lib/study/validation";

const baseEvent = () => ({
  eventId: crypto.randomUUID(), schemaVersion: 1 as const, sessionId: crypto.randomUUID(), clientInstanceId: crypto.randomUUID(), sequenceNo: 1, kind: "semantic_click" as const, clientMonotonicMs: 1, clientWallTimeIso: new Date().toISOString(), route: "/dashboard", payload: {},
});

describe("telemetry redaction and validation", () => {
  it("drops participant text, DOM and gaze-like fields", () => {
    expect(redactTelemetryPayload({ query: "PWX2390", queryLength: 7, innerText: "private", gazeScore: 0.8, count: 2 })).toEqual({ queryLength: 7, count: 2 });
    expect(redactEventTarget("not a stable target")).toBeUndefined();
  });

  it("rejects only the invalid event and keeps the rest of the batch", () => {
    const good = baseEvent();
    const bad = { ...baseEvent(), unexpected: true };
    const { valid, rejected } = parseEventItems([good, bad]);
    expect(valid.map((event) => event.eventId)).toEqual([good.eventId]);
    expect(rejected).toEqual([bad.eventId]);
  });

  it("accepts zoom up to Google's street level and plates from the full scenario", () => {
    const zoom = { ...baseEvent(), kind: "map_zoom_changed" as const, payload: { zoom: 21 } };
    const log = { ...baseEvent(), kind: "log_event_opened" as const, payload: { bikeId: "WRT1J76" } };
    expect(parseEventItems([zoom, log]).rejected).toEqual([]);
  });

  it("rejects a pointer chunk with a gap above the limit without blocking the others", () => {
    const chunk = (dtMs: number) => ({
      chunkId: crypto.randomUUID(), sessionId: crypto.randomUUID(), clientInstanceId: crypto.randomUUID(), startedMonotonicMs: 0, endedMonotonicMs: 1, route: "/operacao",
      samples: [{ dtMs, xNormalized: 0.5, yNormalized: 0.5, scrollX: 0, scrollY: 0, viewportWidth: 100, viewportHeight: 100 }],
    });
    const good = chunk(1_000);
    const bad = chunk(90_000);
    const { valid, rejected } = parsePointerItems([good, bad]);
    expect(valid).toHaveLength(1);
    expect(rejected).toEqual([bad.chunkId]);
  });

  it("keeps window focus metadata and strips payload fields outside the event contract", () => {
    const event = { ...baseEvent(), kind: "window_focus_changed" as const, payload: { focused: true, internalNote: "not collected" } };
    const { valid } = parseEventItems([event]);
    expect(valid[0].payload).toEqual({ focused: true });
  });
});
