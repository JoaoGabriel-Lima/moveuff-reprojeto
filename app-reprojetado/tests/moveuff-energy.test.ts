import { describe, expect, it } from "vitest";
import { fleetGeneration, formatWatts, stationPower, statusOfRatio } from "@/lib/moveuff/energy";
import { runtimeFor, studyRuntime } from "@/lib/study/study-runtime";

const evalSnap = studyRuntime.getSnapshot(0);
const demoSnap = runtimeFor("fleet-demo").getSnapshot(0);

describe("geração de energia por estação", () => {
  it("classifica pela razão com o esperado", () => {
    expect(statusOfRatio(1.05)).toBe("ok");
    expect(statusOfRatio(0.8)).toBe("ok");
    expect(statusOfRatio(0.79)).toBe("low");
    expect(statusOfRatio(0.1)).toBe("low");
    expect(statusOfRatio(0.09)).toBe("none");
  });

  it("só estação de recarga gera; a de travas fica de fora", () => {
    const [recharge, lock] = evalSnap.stations;
    expect(stationPower(recharge)).toMatchObject({ watts: 1140, expectedW: 1200, status: "ok" });
    expect(stationPower(lock)).toBeNull();
  });

  it("no cenário de avaliação a geração está normal (o que a operadora quer ver)", () => {
    const g = fleetGeneration(evalSnap.stations);
    expect(g.status).toBe("ok");
    expect(g.problems).toHaveLength(0);
    expect(g.totalW).toBe(1140);
  });

  it("na demonstração, a do Gragoatá gera abaixo do esperado e aparece como problema", () => {
    const g = fleetGeneration(demoSnap.stations);
    expect(g.stations).toHaveLength(4);
    expect(g.status).toBe("low");
    expect(g.problems.map((p) => p.station.id)).toEqual(["station-recharge-2"]);
  });

  it("formata watts e quilowatts", () => {
    expect(formatWatts(240)).toBe("240 W");
    expect(formatWatts(1140)).toBe("1,14 kW");
  });
});
