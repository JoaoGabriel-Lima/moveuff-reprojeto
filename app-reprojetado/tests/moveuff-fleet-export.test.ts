import { describe, expect, it } from "vitest";
import { energySummary, fleetCsv } from "@/lib/moveuff/fleet-export";
import { studyRuntime } from "@/lib/study/study-runtime";

const snap = studyRuntime.getSnapshot(0);

describe("exportação da frota", () => {
  it("gera cabeçalho em português e uma linha por bicicleta, com vírgula decimal", () => {
    const [header, ...lines] = fleetCsv(snap.bikes, snap.scenarioTime).split("\r\n");
    expect(header.startsWith("Placa;Estado;Motivo")).toBe(true);
    expect(lines).toHaveLength(3);
    const pwx = lines.find((l) => l.startsWith("PWX2390"))!;
    expect(pwx).toContain("Atenção;Comunicação degradada;18;Degradada;13:58;12;");
    expect(pwx).toContain("-22,899027");
  });

  it("resume a energia", () => {
    const s = energySummary(snap.bikes);
    expect(s.average).toBe(Math.round((18 + 86 + 92) / 3));
    expect(s.lowest?.id).toBe("PWX2390");
    expect(s.below20).toBe(1);
  });
});
