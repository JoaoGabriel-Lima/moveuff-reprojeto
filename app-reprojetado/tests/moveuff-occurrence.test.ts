import { describe, expect, it } from "vitest";
import { buildOccurrence, compareOccurrences, problemStart, type OccurrenceContext } from "@/lib/moveuff/occurrence";
import { createScenarioRuntime } from "@/lib/study/scenario-engine";

const runtime = createScenarioRuntime();
const snapshot = runtime.getSnapshot(0);

function ctxFor(id: "PWX2390" | "PYT1238" | "YHG4369"): OccurrenceContext {
  return {
    bikes: snapshot.bikes,
    stations: snapshot.stations,
    events: runtime.getBikeEvents(id),
    scenarioIso: snapshot.scenarioTime,
  };
}

describe("ocorrência", () => {
  const pwx = snapshot.bikes.find((b) => b.id === "PWX2390")!;
  const occ = buildOccurrence(pwx, ctxFor("PWX2390"))!;

  it("não abre ocorrência para bicicleta normal", () => {
    const yhg = snapshot.bikes.find((b) => b.id === "YHG4369")!;
    expect(buildOccurrence(yhg, ctxFor("YHG4369"))).toBeNull();
  });

  it("começa em 'Nova' e conta o desde a partir do primeiro aviso", () => {
    expect(occ.state).toBe("new");
    expect(occ.sinceTime).toBe("13:44");
    expect(occ.sinceAgeMs).toBe(26 * 60_000);
    expect(occ.id).toBe("OC-PWX2390");
  });

  it("o desde ignora avisos anteriores a uma normalização", () => {
    const events = [
      { id: "a", bikeId: "PWX2390", scenarioTime: "10:00", kind: "communication", severity: "warning", title: "", description: "" },
      { id: "b", bikeId: "PWX2390", scenarioTime: "11:00", kind: "communication", severity: "info", title: "", description: "" },
      { id: "c", bikeId: "PWX2390", scenarioTime: "12:00", kind: "communication", severity: "warning", title: "", description: "" },
    ] as const;
    expect(problemStart(events)).toBe("12:00");
  });

  it("separa o que não se sabe e traz as quatro hipóteses de comunicação", () => {
    expect(occ.unknown.length).toBeGreaterThan(0);
    expect(occ.hypotheses.map((h) => h.id)).toEqual(["rede", "regiao", "equipamento", "bateria"]);
  });

  it("usa os vizinhos como evidência contra problema geral de rede", () => {
    const rede = occ.hypotheses.find((h) => h.id === "rede")!;
    expect(rede.evidence).toEqual([{ tone: "against", text: "As outras 2 bicicletas comunicam normalmente." }]);
  });

  it("não compara com vizinha distante demais", () => {
    const regiao = occ.hypotheses.find((h) => h.id === "regiao")!;
    expect(regiao.evidence[0].tone).toBe("neutral");
  });

  it("bateria abaixo de 20% conta a favor", () => {
    const bateria = occ.hypotheses.find((h) => h.id === "bateria")!;
    expect(bateria.evidence[0].tone).toBe("for");
  });

  it("linha do tempo vem do mais recente para o mais antigo", () => {
    const times = occ.timeline.map((e) => e.scenarioTime);
    expect([...times].sort().reverse()).toEqual(times);
  });

  it("ordena a fila por gravidade e depois por antiguidade", () => {
    const base = { ...occ };
    const crit = { ...base, level: "crit" as const };
    const older = { ...base, sinceAgeMs: 99 * 60_000 };
    expect(compareOccurrences(crit, base)).toBeLessThan(0);
    expect(compareOccurrences(older, base)).toBeLessThan(0);
  });
});
