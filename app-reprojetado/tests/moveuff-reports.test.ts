import { describe, expect, it } from "vitest";
import { initialOperations, operationsReducer, type OperationsAction } from "@/lib/moveuff/operations";
import { repliesOf, reportStatus, reportsFor } from "@/lib/moveuff/reports";
import { FLEET_DEMO_SCENARIO } from "@/lib/study/scenarios/fleet-demo";
import { ROUND_ONE_SCENARIO } from "@/lib/study/scenarios/round-one-v1";

const run = (actions: OperationsAction[]) => actions.reduce(operationsReducer, initialOperations);
const AT = "2026-06-02T17:12:00.000Z";

describe("relatos de usuários", () => {
  const reports = reportsFor(FLEET_DEMO_SCENARIO);
  const pneu = reports.find((r) => r.bikeId === "UYI4K09")!;

  it("a demonstração traz o histórico da manhã e o relato do cenário, em ordem", () => {
    expect(reports.map((r) => r.id)).toEqual(["RL-001", "RL-002", "RL-003"]);
    expect(pneu.id).toBe("RL-003");
    expect(pneu.category).toBe("tire");
    expect(reports.map((r) => reportStatus(r, initialOperations))).toEqual(["archived", "archived", "new"]);
  });

  it("o cenário da avaliação não ganha relatos", () => {
    expect(reportsFor(ROUND_ONE_SCENARIO)).toEqual([]);
  });

  it("chamado aberto depois do relato o encaminha", () => {
    const s = run([
      {
        type: "dispatch",
        atIso: AT,
        call: {
          bikeId: "UYI4K09",
          occurrenceId: null,
          hypothesisId: null,
          hypothesisTitle: null,
          evidence: [],
          position: pneu.position,
          positionTime: "14:09",
          note: "pneu",
        },
      },
    ]);
    expect(reportStatus(pneu, s)).toBe("forwarded");
  });

  it("arquivar guarda motivo e autor e vai para o registro, uma vez só", () => {
    const archive: OperationsAction = { type: "report-archive", atIso: AT, author: "Ana", id: pneu.id, bikeId: "UYI4K09", reason: "duplicate" };
    const s = run([archive, archive]);
    expect(reportStatus(pneu, s)).toBe("archived");
    expect(s.reportArchives[pneu.id]).toMatchObject({ author: "Ana", reason: "duplicate" });
    expect(s.log.map((l) => l.title)).toEqual(["Relato RL-003 arquivado"]);
  });

  it("respostas são as mensagens ao mesmo usuário sobre a mesma bicicleta", () => {
    const s = run([
      { type: "message", atIso: AT, bikeId: "UYI4K09", userCode: pneu.userCode, text: "Obrigado pelo aviso." },
      { type: "message", atIso: AT, bikeId: "UYI4K09", userCode: "U-0000", text: "Outra pessoa." },
    ]);
    expect(repliesOf(pneu, s).map((m) => m.text)).toEqual(["Obrigado pelo aviso."]);
  });
});
