import { describe, expect, it } from "vitest";
import { ROUND_ONE_SCENARIO } from "@/lib/study/scenarios/round-one-v1";
import { causeOf, countFleet, levelOf, matchesFilter } from "@/lib/moveuff/fleet-state";
import { distanceMeters, formatDistance } from "@/lib/moveuff/geo";
import { formatAge, readingAgeMs } from "@/lib/moveuff/format";

const { bikes, stations } = ROUND_ONE_SCENARIO;

describe("estado da frota", () => {
  it("deriva o nível a partir de status e comunicação", () => {
    expect(levelOf({ status: "normal", communication: "normal" })).toBe("ok");
    expect(levelOf({ status: "attention", communication: "degraded" })).toBe("warn");
    expect(levelOf({ status: "normal", communication: "degraded" })).toBe("warn");
    expect(levelOf({ status: "normal", communication: "lost" })).toBe("offline");
    expect(levelOf({ status: "offline", communication: "normal" })).toBe("offline");
  });

  it("conta o cenário da primeira rodada: 1 em uso, 1 na estação, 1 em atenção", () => {
    expect(countFleet(bikes, stations)).toEqual({ inUse: 1, docked: 1, attention: 1, offline: 0 });
  });

  it("filtra por categoria", () => {
    const pwx = bikes.find((b) => b.id === "PWX2390")!;
    expect(matchesFilter("attention", pwx, stations)).toBe(true);
    expect(matchesFilter("inUse", pwx, stations)).toBe(false);
    expect(matchesFilter("all", pwx, stations)).toBe(true);
  });
});

describe("formatação de idade", () => {
  it("escolhe a unidade pela grandeza", () => {
    expect(formatAge(500)).toBe("Agora");
    expect(formatAge(4_000)).toBe("Há 4 s");
    expect(formatAge(12 * 60_000)).toBe("Há 12 min");
    expect(formatAge(3 * 3_600_000)).toBe("Há 3 h");
    expect(formatAge(-1)).toBe("Agora");
  });

  it("calcula a idade da última leitura no relógio do cenário", () => {
    expect(readingAgeMs("13:58", "2026-06-02T17:10:00.000Z")).toBe(12 * 60_000);
    expect(readingAgeMs("texto", "2026-06-02T17:10:00.000Z")).toBeNull();
  });
});

describe("causa do alerta", () => {
  it("prioriza comunicação, depois bateria, depois o genérico", () => {
    const pwx = bikes.find((b) => b.id === "PWX2390")!;
    expect(causeOf(pwx)).toBe("comm-degraded");
    expect(causeOf({ status: "attention", communication: "normal", batteryPercent: 12 })).toBe("battery-low");
    expect(causeOf({ status: "attention", communication: "normal", batteryPercent: 80 })).toBe("generic");
    expect(causeOf({ status: "normal", communication: "lost", batteryPercent: 80 })).toBe("comm-lost");
    expect(causeOf({ status: "normal", communication: "normal", batteryPercent: 5 })).toBe("none");
  });
});

describe("distância", () => {
  it("calcula em metros e formata", () => {
    const a = { lat: -22.9, lng: -43.13 };
    const b = { lat: -22.9, lng: -43.12 };
    const d = distanceMeters(a, b);
    expect(d).toBeGreaterThan(1000);
    expect(d).toBeLessThan(1100);
    expect(formatDistance(640)).toBe("640 m");
    expect(formatDistance(1430)).toBe("1,4 km");
  });
});
