import { describe, expect, it } from "vitest";
import { newAlertLevel, newAlerts, type OpenLevels } from "@/lib/moveuff/alert-sound";

const levels = (entries: Array<[string, "crit" | "warn" | "info" | "offline"]>): OpenLevels => new Map(entries);

describe("alerta sonoro: quando toca", () => {
  it("a primeira leitura só memoriza: abrir a página nunca toca", () => {
    expect(newAlertLevel(null, levels([["PWX2390", "warn"]]))).toBeNull();
  });

  it("ocorrência nova toca, no nível dela", () => {
    const before = levels([["PWX2390", "warn"]]);
    expect(newAlertLevel(before, levels([["PWX2390", "warn"], ["ZXC8G54", "crit"]]))).toBe("crit");
    expect(newAlertLevel(before, levels([["PWX2390", "warn"], ["BSE5H67", "warn"]]))).toBe("warn");
  });

  it("a que já estava aberta não toca de novo, nem muda de aviso para aviso", () => {
    const before = levels([["PWX2390", "warn"]]);
    expect(newAlertLevel(before, levels([["PWX2390", "warn"]]))).toBeNull();
    expect(newAlertLevel(before, levels([["PWX2390", "offline"]]))).toBeNull();
  });

  it("passar a crítica toca uma vez; já crítica não repete", () => {
    expect(newAlertLevel(levels([["PWX2390", "warn"]]), levels([["PWX2390", "crit"]]))).toBe("crit");
    expect(newAlertLevel(levels([["PWX2390", "crit"]]), levels([["PWX2390", "crit"]]))).toBeNull();
  });

  it("informativa não toca, e resolver (sumir da lista) também não", () => {
    expect(newAlertLevel(levels([]), levels([["UYI4K09", "info"]]))).toBeNull();
    expect(newAlertLevel(levels([["PWX2390", "crit"]]), levels([]))).toBeNull();
  });

  it("várias ao mesmo tempo: vale o pior", () => {
    expect(newAlertLevel(levels([]), levels([["A", "warn"], ["B", "crit"], ["C", "offline"]]))).toBe("crit");
    expect(newAlertLevel(levels([]), levels([["A", "warn"], ["C", "offline"]]))).toBe("offline");
  });
});

describe("aviso de ocorrência nova: quais bicicletas", () => {
  it("lista só as novas, da mais grave para a menos grave", () => {
    const before = levels([["PWX2390", "warn"]]);
    const now = levels([["PWX2390", "warn"], ["BSE5H67", "warn"], ["ZXC8G54", "crit"]]);
    expect(newAlerts(before, now)).toEqual([
      { id: "ZXC8G54", level: "crit" },
      { id: "BSE5H67", level: "warn" },
    ]);
  });

  it("não avisa na primeira leitura", () => {
    expect(newAlerts(null, levels([["PWX2390", "crit"]]))).toEqual([]);
  });
});
