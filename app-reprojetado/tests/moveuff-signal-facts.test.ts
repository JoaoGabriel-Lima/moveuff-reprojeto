import { describe, expect, it } from "vitest";
import { createScenarioRuntime } from "@/lib/study/scenario-engine";
import { bikeFactsOf } from "@/lib/moveuff/bike-facts";
import { SIGNAL_BARS_TOTAL, signalOf } from "@/lib/moveuff/signal";

const runtime = createScenarioRuntime();
const snap = runtime.getSnapshot(0);
const bike = (id: string) => snap.bikes.find((b) => b.id === id)!;
const factsOf = (id: string) => bikeFactsOf(bike(id), snap.bikes, snap.stations);

describe("sinal em barras", () => {
  it("cada estado de comunicação vira um número de barras de 0 a 3", () => {
    expect(signalOf("normal")).toEqual({ bars: 3, label: "Bom" });
    expect(signalOf("degraded")).toEqual({ bars: 1, label: "Fraco" });
    expect(signalOf("lost")).toEqual({ bars: 0, label: "Sem sinal" });
    expect(SIGNAL_BARS_TOTAL).toBe(3);
  });
});

describe("fatos da bicicleta", () => {
  it("traz o código do controlador quando o cenário informa, e nada quando não informa", () => {
    expect(factsOf("PWX2390").faultCode).toEqual({ code: "E-204", description: "Perda de pacotes na telemetria" });
    expect(factsOf("YHG4369").faultCode).toBeNull();
  });

  it("diz se a bicicleta encaixada na doca está carregando; fora da doca não há o que dizer", () => {
    expect(factsOf("YHG4369").charging).toBe(true);
    expect(factsOf("PWX2390").charging).toBeNull();
    expect(factsOf("PYT1238").charging).toBeNull();
  });
});

describe("hidrogênio da estação", () => {
  it("só a estação de recarga abastece hidrogênio", () => {
    const recharge = snap.stations.find((s) => s.id === "station-recharge-1")!;
    const lock = snap.stations.find((s) => s.id === "station-lock-1")!;
    expect(recharge.hydrogen).toMatchObject({ status: "ready" });
    expect(recharge.hydrogen!.tankPercent).toBeGreaterThan(0);
    expect(lock.hydrogen).toBeUndefined();
  });
});
