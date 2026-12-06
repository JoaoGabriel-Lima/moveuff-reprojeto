import { describe, expect, it } from "vitest";
import { createScenarioRuntime } from "@/lib/study/scenario-engine";
import { ROUND_ONE_SCENARIO } from "@/lib/study/scenarios/round-one-v1";

describe("round-one-v1 scenario", () => {
  it("keeps the T2 facts fixed", () => {
    const bike = ROUND_ONE_SCENARIO.bikes.find((item) => item.id === "PWX2390");
    expect(bike).toMatchObject({
      status: "attention",
      batteryPercent: 18,
      communication: "degraded",
      lastReadingScenarioTime: "13:58",
      expectedAreaId: "uff-campus",
    });
    expect(ROUND_ONE_SCENARIO.events.filter((event) => event.bikeId === "PWX2390")).toHaveLength(5);
  });

  it("interpolates and resets the historical PYT1238 route deterministically", () => {
    const runtime = createScenarioRuntime();
    const route = ROUND_ONE_SCENARIO.bikes.find((item) => item.id === "PYT1238")?.route ?? [];
    expect(runtime.getBike("PYT1238", 0)?.position).toEqual(route[0]);
    expect(runtime.getBike("PYT1238", 4_000)?.position).toEqual({ x: 250, y: 500 });
    expect(runtime.getBike("PYT1238", 8_000)?.position).toEqual(route[1]);
    expect(runtime.getBike("PYT1238", 80_000)?.position).toEqual(route[0]);
    expect(runtime.getBike("PYT1238", 80_000)?.position).toEqual(
      runtime.getBike("PYT1238", 80_000)?.position,
    );
  });

  it("keeps the Google Maps route deterministic and geographic", () => {
    const runtime = createScenarioRuntime();
    const route = ROUND_ONE_SCENARIO.bikes.find((item) => item.id === "PYT1238")?.geoRoute ?? [];
    expect(runtime.getBike("PYT1238", 0)?.geoPosition).toEqual(route[0]);
    expect(runtime.getBike("PYT1238", 4_000)?.geoPosition).toEqual({
      lat: (route[0].lat + route[1].lat) / 2,
      lng: (route[0].lng + route[1].lng) / 2,
    });
    expect(runtime.getBike("PYT1238", (route.length - 1) * 8_000)?.geoPosition).toEqual(route[0]);
  });

  it("keeps a bike without a route stationary at its geographic initial position", () => {
    const runtime = createScenarioRuntime();
    const snapshot = runtime.getSnapshot(37_000);
    const bike = snapshot.bikes.find((item) => item.id === "YHG4369");

    expect(bike?.geoPosition).toEqual({ lat: -22.896, lng: -43.123 });
    expect(bike?.geoRouteHistory).toEqual([{ lat: -22.896, lng: -43.123 }]);
  });

  it("does not mutate the exported scenario while producing snapshots", () => {
    const runtime = createScenarioRuntime();
    const first = runtime.getSnapshot(5_000);
    const second = runtime.getSnapshot(5_000);
    expect(first).toEqual(second);
    expect(first.bikes.find((bike) => bike.id === "PYT1238")?.position).not.toBe(
      ROUND_ONE_SCENARIO.bikes.find((bike) => bike.id === "PYT1238")?.initialPosition,
    );
    expect(first.bikes.find((bike) => bike.id === "PYT1238")?.geoPosition).toMatchObject({
      lat: expect.any(Number),
      lng: expect.any(Number),
    });
    expect(ROUND_ONE_SCENARIO.bikes.find((bike) => bike.id === "PYT1238")?.initialPosition).toEqual({ x: 230, y: 520 });
  });
});
