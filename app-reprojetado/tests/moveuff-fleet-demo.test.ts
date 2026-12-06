import { describe, expect, it } from "vitest";
import { buildOccurrence } from "@/lib/moveuff/occurrence";
import { levelOf, countFleet } from "@/lib/moveuff/fleet-state";
import { evaluateUrgency } from "@/lib/moveuff/urgency";
import { chooseScenario, runtimeFor, studyRuntime } from "@/lib/study/study-runtime";

const demo = runtimeFor("fleet-demo");
const at = (ms: number) => demo.getSnapshot(ms);
const bike = (id: string, ms = 0) => at(ms).bikes.find((b) => b.id === id)!;

describe("cenário de avaliação não muda", () => {
  const snap = studyRuntime.getSnapshot(0);
  it("segue com três bicicletas e a PWX2390 em atenção (sem escalar)", () => {
    expect(snap.bikes).toHaveLength(3);
    expect(levelOf(snap.bikes.find((b) => b.id === "PWX2390")!)).toBe("warn");
    expect(snap.bikes.every((b) => b.facts === undefined)).toBe(true);
  });
  it("mesmo após horas, a PWX2390 de avaliação não vira crítica (não há noCommSince)", () => {
    const later = studyRuntime.getSnapshot(3 * 3_600_000);
    expect(levelOf(later.bikes.find((b) => b.id === "PWX2390")!)).toBe("warn");
  });
});

describe("seleção de cenário", () => {
  const noSession = { hasSession: false, sessionScenario: null };
  it("numa sessão de estudo vale o cenário da sessão, não o pedido da pessoa", () => {
    expect(chooseScenario("fleet-demo", { hasSession: true, sessionScenario: "round-one-v1" })).toBe("round-one-v1");
    expect(chooseScenario("round-one-v1", { hasSession: true, sessionScenario: "fleet-demo" })).toBe("fleet-demo");
  });
  it("enquanto a sessão não responde, fica no cenário de avaliação", () => {
    expect(chooseScenario("fleet-demo", { hasSession: true, sessionScenario: null })).toBe("round-one-v1");
  });
  it("quem entra sem pedir nada vê a demonstração; a avaliação só se for pedida", () => {
    expect(chooseScenario(null, noSession)).toBe("fleet-demo");
    expect(chooseScenario("fleet-demo", noSession)).toBe("fleet-demo");
    expect(chooseScenario("round-one-v1", noSession)).toBe("round-one-v1");
  });
});

describe("fleet-demo: causas possíveis", () => {
  const snap = at(20 * 60_000);
  const occurrenceOf = (id: string) =>
    buildOccurrence(snap.bikes.find((b) => b.id === id)!, {
      bikes: snap.bikes,
      stations: snap.stations,
      events: demo.getBikeEvents(id),
      scenarioIso: snap.scenarioTime,
    })!;

  it("cada bicicleta com falha traz hipóteses próprias, todas com evidência", () => {
    const titles = ["PWX2390", "WRT1J76", "HJK3E90", "QTD9A12"].map((id) => occurrenceOf(id).hypotheses.map((h) => h.id));
    expect(titles[0]).toEqual(["rede", "regiao", "equipamento", "bateria"]);
    expect(titles[1]).toEqual(["vazamento", "sensor", "consumo"]);
    expect(titles[2]).toEqual(["carga", "defeito", "retirada"]);
    expect(titles[3]).toEqual(["esquecida", "passeio", "devolucao"]);
    for (const id of ["WRT1J76", "HJK3E90", "QTD9A12"]) for (const h of occurrenceOf(id).hypotheses) expect(h.evidence.length, `${id} ${h.id}`).toBeGreaterThan(0);
  });

  it("a evidência sai dos dados da bicicleta", () => {
    const vazamento = occurrenceOf("WRT1J76").hypotheses[0];
    expect(vazamento.evidence.map((e) => e.text)).toEqual(["A pressão caiu de forma anormal e está em 6 bar.", "O controlador informa E-402 (queda de pressão no tanque)."]);
    expect(occurrenceOf("HJK3E90").hypotheses[0].evidence[0].text).toBe("Bateria em 9%, abaixo de 20%.");
  });
});

describe("fleet-demo", () => {
  it("tem 15 bicicletas com placas únicas", () => {
    const ids = at(0).bikes.map((b) => b.id);
    expect(ids).toHaveLength(15);
    expect(new Set(ids).size).toBe(15);
  });

  it("só quatro têm falha: duas críticas e duas em atenção, cada uma de um tipo", () => {
    const faulty = at(20 * 60_000)
      .bikes.filter((b) => ["crit", "warn", "offline"].includes(levelOf(b)))
      .map((b) => `${b.id} ${levelOf(b)} ${b.urgency?.rule}`)
      .sort();
    expect(faulty).toEqual(["HJK3E90 warn battery-low-in-use", "PWX2390 crit comm-lost-long", "QTD9A12 warn long-use", "WRT1J76 crit hydrogen"]);
  });

  it("todas as bicicletas com falha, em uso ou normais têm trajeto, menos a PWX2390 (sem comunicação) e as docadas", () => {
    const docked = new Set(at(0).stations.flatMap((s) => s.docks.filter((d) => d.occupied).map((d) => d.bikeId)));
    const withoutRoute = at(0).bikes.filter((b) => !(b.route && b.route.length > 1)).map((b) => b.id);
    expect(withoutRoute.sort()).toEqual(["PWX2390", "YHG4369"]);
    expect(docked.has("YHG4369")).toBe(true);
  });

  it("a PWX2390 começa em atenção e vira crítica depois de 15 min sem comunicação", () => {
    expect(levelOf(bike("PWX2390", 0))).toBe("warn");
    expect(bike("PWX2390", 0).urgency?.rule).toBe("comm-degraded");
    expect(levelOf(bike("PWX2390", 2 * 60_000))).toBe("crit");
    expect(bike("PWX2390", 2 * 60_000).urgency?.rule).toBe("comm-lost-long");
  });

  it("o relato de usuário é informativo, não 'em atenção'; a devolução rápida deixou de ser alerta", () => {
    expect(levelOf(bike("LMN2C45"))).toBe("ok");
    expect(levelOf(bike("UYI4K09"))).toBe("info");
    const counts = countFleet(at(20 * 60_000).bikes, at(20 * 60_000).stations);
    expect(counts.attention).toBe(4);
  });

  it("a regra mais grave vence", () => {
    const rule = evaluateUrgency(
      { batteryPercent: 5, communication: "degraded", facts: { speedKmh: 50, noCommSince: "13:00" } },
      { nowIso: "2026-06-02T17:10:00.000Z", docked: false, moving: true },
    );
    expect(rule?.level).toBe("crit");
  });
});
