import { describe, expect, it } from "vitest";
import { createScenarioRuntime } from "@/lib/study/scenario-engine";
import { loanFor, loanHistoryFor } from "@/lib/moveuff/loan";
import { LIVE_TRIP_ID, liveTripOf, pastPath, tripsOf } from "@/lib/moveuff/trips";
import { distanceMeters } from "@/lib/moveuff/geo";

const runtime = createScenarioRuntime();
const snap = runtime.getSnapshot(0);
const bike = (id: string) => snap.bikes.find((b) => b.id === id)!;

describe("empréstimo sem identidade", () => {
  it("existe para toda bicicleta fora da doca, com pseudônimo estável e sem dado pessoal", () => {
    const loan = loanFor(bike("PYT1238"), snap.stations)!;
    expect(loan.userCode).toMatch(/^U-[0-9A-F]{4}$/);
    expect(loanFor(bike("PYT1238"), snap.stations)).toEqual(loan);
    expect(Object.keys(loan).sort()).toEqual(["priorUses", "sinceMinutes", "userCode"]);
    expect(loanFor(bike("PWX2390"), snap.stations)).not.toBeNull();
  });

  it("bicicleta encaixada na doca não tem empréstimo", () => {
    expect(loanFor(bike("YHG4369"), snap.stations)).toBeNull();
  });
});

describe("histórico de empréstimos", () => {
  const history = loanHistoryFor(bike("PWX2390"), snap.stations);

  it("é estável, vem do mais recente ao mais antigo e só traz pseudônimos", () => {
    expect(loanHistoryFor(bike("PWX2390"), snap.stations)).toEqual(history);
    expect(history.length).toBeGreaterThan(60);
    expect(history.length).toBeLessThanOrEqual(270);
    expect(Math.max(...history.map((l) => l.daysAgo))).toBeLessThanOrEqual(90);
    for (let i = 1; i < history.length; i += 1) {
      expect(history[i].daysAgo).toBeGreaterThanOrEqual(history[i - 1].daysAgo);
    }
    for (const loan of history) {
      expect(loan.userCode).toMatch(/^U-[0-9A-F]{4}$/);
      expect(loan.endMinuteOfDay - loan.durationMin).toBeGreaterThanOrEqual(6 * 60);
      expect(loan.endMinuteOfDay).toBeLessThan(24 * 60);
      expect(snap.stations.map((s) => s.name)).toContain(loan.toStation);
    }
  });

  it("no mesmo dia, os usos não se sobrepõem", () => {
    for (let i = 1; i < history.length; i += 1) {
      const [later, earlier] = [history[i - 1], history[i]];
      if (later.daysAgo === earlier.daysAgo) expect(earlier.endMinuteOfDay).toBeLessThanOrEqual(later.endMinuteOfDay - later.durationMin);
    }
  });

  it("cada bicicleta tem o seu", () => {
    expect(loanHistoryFor(bike("PYT1238"), snap.stations)).not.toEqual(history);
  });
});

describe("trajeto já percorrido", () => {
  const route = bike("PYT1238").geoRoute!;

  it("o mapa só conhece o caminho feito até agora, nunca o que vem pela frente", () => {
    expect(runtime.getBike("PYT1238", 0)!.geoRouteHistory).toHaveLength(2);
    const later = runtime.getBike("PYT1238", 5 * 8_000 + 4_000)!;
    expect(later.geoRouteHistory).toHaveLength(7);
    expect(later.geoRouteHistory[6]).toEqual(later.geoPosition);
    expect(later.geoRouteHistory.length).toBeLessThan(route.length);
  });

  it("a viagem ao vivo termina na posição de agora, sem destino e com a bateria atual", () => {
    const now = runtime.getSnapshot(10 * 8_000);
    const pyt = now.bikes.find((b) => b.id === "PYT1238")!;
    const trip = liveTripOf(pyt, now.stations, now.scenarioTime)!;
    expect(trip.id).toBe(LIVE_TRIP_ID);
    expect(trip.toStation).toBeNull();
    expect(trip.endClock).toBeNull();
    expect(trip.fromStation).toBe("Recarga 1");
    const last = trip.points[trip.points.length - 1];
    expect(last.position).toEqual(pyt.geoPosition);
    expect(last.batteryPercent).toBe(pyt.batteryPercent);
    expect(trip.points.every((p) => p.speedKmh >= 0 && p.speedKmh <= 32)).toBe(true);
  });

  it("bicicleta parada ou sem rota não tem viagem ao vivo", () => {
    expect(liveTripOf(bike("PWX2390"), snap.stations, snap.scenarioTime)).toBeNull();
    expect(liveTripOf(bike("YHG4369"), snap.stations, snap.scenarioTime)).toBeNull();
  });
});

describe("viagens anteriores", () => {
  const trips = tripsOf(bike("YHG4369"), snap.bikes, snap.stations, snap.scenarioTime);

  it("uma por uso do histórico, cada uma indo da estação de retirada à de devolução", () => {
    expect(trips).toHaveLength(loanHistoryFor(bike("YHG4369"), snap.stations).length);
    for (const trip of trips) {
      const from = snap.stations.find((s) => s.name.endsWith(trip.fromStation!))!;
      const to = snap.stations.find((s) => s.name.endsWith(trip.toStation!))!;
      expect(trip.points[0].position).toEqual(from.geoPosition);
      expect(trip.points[trip.points.length - 1].position).toEqual(to.geoPosition);
      expect(trip.points[trip.points.length - 1].offsetSeconds).toBe(trip.durationMin * 60);
      expect(trip.points[trip.points.length - 1].clock).toBe(trip.endClock);
      expect(trip.distanceM).toBeGreaterThan(100);
      expect(trip.points.slice(1).filter((p) => p.speedKmh > 0).every((p) => p.speedKmh >= 5 && p.speedKmh <= 32)).toBe(true);
    }
  });

  it("é estável e a viagem atual vem primeiro quando existe", () => {
    expect(tripsOf(bike("YHG4369"), snap.bikes, snap.stations, snap.scenarioTime)).toEqual(trips);
    const moving = runtime.getSnapshot(10 * 8_000);
    const pyt = tripsOf(moving.bikes.find((b) => b.id === "PYT1238")!, moving.bikes, moving.stations, moving.scenarioTime);
    expect(pyt[0].live).toBe(true);
    expect(pyt.slice(1).every((t) => !t.live)).toBe(true);
  });

  it("saindo e voltando à mesma estação, faz um passeio de ida e volta pelas ruas", () => {
    const route = bike("PYT1238").geoRoute!;
    const station = snap.stations[0].geoPosition;
    const path = pastPath(route, station, station, 5);
    expect(path[0]).toEqual(station);
    expect(path[path.length - 1]).toEqual(station);
    const far = Math.max(...path.map((p) => distanceMeters(p, station)));
    expect(far).toBeGreaterThan(100);
  });
});

describe("carregamento nas docas", () => {
  it("as docas ocupadas da estação de recarga informam que a bicicleta está carregando", () => {
    const occupied = snap.stations.flatMap((st) => st.docks).filter((d) => d.occupied);
    expect(occupied.length).toBeGreaterThan(0);
    expect(occupied.every((d) => d.charging === true)).toBe(true);
  });
});
