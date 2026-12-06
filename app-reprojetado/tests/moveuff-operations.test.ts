import { describe, expect, it } from "vitest";
import {
  canAdvance,
  initialOperations,
  operationsReducer,
  remoteEffects,
  stateOf,
  stateText,
  type OperationsAction,
  type OperationsState,
} from "@/lib/moveuff/operations";
import { scenarioClock } from "@/lib/moveuff/format";

const AT = "2026-06-02T17:10:00.000Z";
const run = (actions: OperationsAction[], from: OperationsState = initialOperations) => actions.reduce(operationsReducer, from);
const call = {
  bikeId: "PWX2390" as const,
  occurrenceId: "OC-PWX2390",
  hypothesisId: "rede",
  hypothesisTitle: "Problema geral de rede",
  evidence: ["As outras 2 bicicletas comunicam normalmente."],
  position: { lat: -22.899, lng: -43.1307 },
  positionTime: "13:58",
  note: "",
};

describe("ciclo da ocorrência", () => {
  it("segue Nova → Reconhecida → Resolvida e registra no log", () => {
    const s = run([
      { type: "advance", bikeId: "PWX2390", to: "acknowledged", atIso: AT },
      { type: "advance", bikeId: "PWX2390", to: "resolved", atIso: AT },
    ]);
    expect(stateOf(s, "PWX2390")).toBe("resolved");
    expect(s.log.map((l) => l.title)).toEqual(["Ocorrência reconhecida", "Ocorrência resolvida"]);
  });

  it("ignora transição inválida", () => {
    expect(canAdvance("new", "resolved")).toBe(false);
    const s = run([{ type: "advance", bikeId: "PWX2390", to: "resolved", atIso: AT }]);
    expect(stateOf(s, "PWX2390")).toBe("new");
    expect(s.log).toHaveLength(0);
  });

  it("não reabre uma ocorrência resolvida", () => {
    const s = run([
      { type: "advance", bikeId: "PWX2390", to: "acknowledged", atIso: AT },
      { type: "advance", bikeId: "PWX2390", to: "resolved", atIso: AT },
      { type: "advance", bikeId: "PWX2390", to: "acknowledged", atIso: AT },
    ]);
    expect(stateOf(s, "PWX2390")).toBe("resolved");
  });
});

describe("chamado para a equipe de campo", () => {
  it("abre o chamado CH-001, move a ocorrência para Chamado aberto e anexa as evidências", () => {
    const s = run([{ type: "dispatch", atIso: AT, call }]);
    expect(s.calls[0]).toMatchObject({ id: "CH-001", status: "open", hypothesisId: "rede", positionTime: "13:58" });
    expect(stateOf(s, "PWX2390")).toBe("dispatched");
    expect(stateText(s, "PWX2390")).toBe("Chamado aberto · CH-001");
  });

  it("numera os chamados em sequência e não abre dois para a mesma ocorrência encaminhada", () => {
    const s = run([
      { type: "dispatch", atIso: AT, call },
      { type: "dispatch", atIso: AT, call },
    ]);
    expect(s.calls).toHaveLength(1);
  });

  it("concluir a ocorrência conclui o chamado", () => {
    const s = run([
      { type: "dispatch", atIso: AT, call },
      { type: "advance", bikeId: "PWX2390", to: "resolved", atIso: AT },
    ]);
    expect(s.calls[0].status).toBe("done");
  });
});

describe("comandos remotos", () => {
  it("comando entregue tem efeito visível", () => {
    const s = run([{ type: "command", atIso: AT, bikeId: "PYT1238", kind: "lock", deliverable: true }]);
    expect(remoteEffects(s, "PYT1238")).toEqual({ locked: true, assistOff: false, alarm: false });
    expect(s.log[0].title).toBe("Travar bicicleta: comando executado");
  });

  it("bicicleta sem comunicação deixa o comando em fila, sem efeito", () => {
    const s = run([{ type: "command", atIso: AT, bikeId: "PWX2390", kind: "alarm", deliverable: false }]);
    expect(s.commands[0].status).toBe("queued");
    expect(remoteEffects(s, "PWX2390").alarm).toBe(false);
    expect(s.log[0].title).toBe("Acionar alarme: comando em fila");
  });

  it("comando em fila pode ser cancelado; executado não", () => {
    const queued = { type: "command", atIso: AT, bikeId: "PWX2390", kind: "alarm", deliverable: false } as const;
    const s = run([queued, { type: "command-cancel", atIso: AT, id: "cmd-1" }]);
    expect(s.commands[0].status).toBe("canceled");
    expect(s.log[1].title).toBe("Acionar alarme: comando cancelado");
    const done = run([
      { type: "command", atIso: AT, bikeId: "PYT1238", kind: "lock", deliverable: true },
      { type: "command-cancel", atIso: AT, id: "cmd-1" },
    ]);
    expect(done.commands[0].status).toBe("executed");
  });
});

describe("observações", () => {
  it("guarda a nota com o horário e ignora nota vazia", () => {
    const s = run([
      { type: "note", atIso: AT, bikeId: "PWX2390", text: "  Perde sinal perto do bloco G  " },
      { type: "note", atIso: AT, bikeId: "PWX2390", text: "   " },
    ]);
    expect(s.notes).toHaveLength(1);
    expect(s.notes[0].text).toBe("Perde sinal perto do bloco G");
  });
});

describe("relógio do cenário", () => {
  it("formata HH:mm no fuso do cenário", () => {
    expect(scenarioClock(AT)).toBe("14:10");
  });
});

describe("chamado: status", () => {
  const open: OperationsAction = { type: "dispatch", atIso: AT, call };
  it("avança de Aberto para A caminho e Concluído, sem pular nem voltar", () => {
    const base = run([open]);
    expect(run([{ type: "call-status", atIso: AT, id: "CH-001", status: "done" }], base).calls[0].status).toBe("open");
    const enroute = run([{ type: "call-status", atIso: AT, id: "CH-001", status: "enroute" }], base);
    expect(enroute.calls[0].status).toBe("enroute");
    const done = run([{ type: "call-status", atIso: AT, id: "CH-001", status: "done" }], enroute);
    expect(done.calls[0].status).toBe("done");
    expect(run([{ type: "call-status", atIso: AT, id: "CH-001", status: "enroute" }], done).calls[0].status).toBe("done");
  });
});

describe("mensagens ao usuário", () => {
  it("guarda o pseudônimo, nunca dado pessoal, e registra no log", () => {
    const s = run([{ type: "message", atIso: AT, bikeId: "PYT1238", userCode: "U-882A", text: "Devolva a bicicleta, por favor." }]);
    expect(s.messages[0]).toMatchObject({ userCode: "U-882A", bikeId: "PYT1238" });
    expect(Object.keys(s.messages[0]).sort()).toEqual(["atIso", "bikeId", "id", "text", "userCode"]);
    expect(s.log[0].title).toBe("Mensagem enviada ao usuário U-882A");
  });
  it("ignora mensagem vazia e reinicia tudo com reset", () => {
    expect(run([{ type: "message", atIso: AT, bikeId: "PYT1238", userCode: "U-1", text: " " }]).messages).toHaveLength(0);
    expect(run([{ type: "dispatch", atIso: AT, call }, { type: "reset" }])).toEqual(initialOperations);
  });
});

describe("autoria e observações", () => {
  const note: OperationsAction = { type: "note", atIso: AT, author: "Operadora Ana", bikeId: "PWX2390", text: "Freio com folga" };

  it("guarda o nome de quem escreveu a observação e leva o autor ao registro", () => {
    const s = run([note]);
    expect(s.notes[0]).toMatchObject({ author: "Operadora Ana", authorId: "self", text: "Freio com folga" });
    expect(s.log[0]).toMatchObject({ title: "Observação registrada", author: "Operadora Ana" });
  });

  it("exclui só a própria observação, registra a exclusão e permite desfazer", () => {
    const written = run([note]);
    const removed = run([{ type: "note-delete", atIso: AT, author: "Operadora Ana", id: "note-1" }], written);
    expect(removed.notes[0].deletedAtIso).toBe(AT);
    expect(removed.log.map((l) => l.title)).toEqual(["Observação registrada", "Observação removida"]);
    const restored = run([{ type: "note-restore", atIso: AT, author: "Operadora Ana", id: "note-1" }], removed);
    expect(restored.notes[0].deletedAtIso).toBeUndefined();
    expect(restored.log[restored.log.length - 1].title).toBe("Observação restaurada");
  });

  it("não exclui observação de outra pessoa nem uma que já foi excluída", () => {
    const foreign = { ...run([note]), notes: [{ ...run([note]).notes[0], authorId: "outra-pessoa" }] };
    expect(run([{ type: "note-delete", atIso: AT, id: "note-1" }], foreign).notes[0].deletedAtIso).toBeUndefined();
    const removed = run([note, { type: "note-delete", atIso: AT, id: "note-1" }]);
    expect(run([{ type: "note-delete", atIso: AT, id: "note-1" }], removed).log).toHaveLength(2);
  });
});

describe("chamado: autoria e andamento", () => {
  it("registra quem abriu e cada mudança de status com autor e horário", () => {
    const opened = run([{ type: "dispatch", atIso: AT, author: "Operadora Ana", call }]);
    expect(opened.calls[0]).toMatchObject({ author: "Operadora Ana" });
    expect(opened.calls[0].history).toEqual([{ status: "open", atIso: AT, author: "Operadora Ana" }]);
    const enroute = run([{ type: "call-status", atIso: AT, author: "Operador Bruno", id: "CH-001", status: "enroute" }], opened);
    expect(enroute.calls[0].history.map((h) => [h.status, h.author])).toEqual([
      ["open", "Operadora Ana"],
      ["enroute", "Operador Bruno"],
    ]);
  });

  it("aceita chamado aberto à mão, sem ocorrência", () => {
    const manual = run([{ type: "dispatch", atIso: AT, call: { ...call, occurrenceId: null, hypothesisId: null, hypothesisTitle: null, evidence: [], note: "Pneu furado" } }]);
    expect(manual.calls[0]).toMatchObject({ occurrenceId: null, note: "Pneu furado" });
  });
});

describe("resolver a ocorrência conclui os chamados dela", () => {
  const open: OperationsAction = { type: "dispatch", atIso: AT, author: "Operadora Ana", call };

  it("o andamento e o registro mostram a conclusão, não só o status", () => {
    const s = run([open, { type: "advance", bikeId: "PWX2390", to: "resolved", atIso: AT, author: "Operador Bruno" }]);
    expect(s.calls[0].status).toBe("done");
    expect(s.calls[0].history.map((h) => [h.status, h.author])).toEqual([
      ["open", "Operadora Ana"],
      ["done", "Operador Bruno"],
    ]);
    expect(s.log.map((l) => l.title)).toEqual(["Chamado CH-001 aberto", "Chamado CH-001: concluído", "Ocorrência resolvida"]);
  });

  it("um chamado já concluído à mão não ganha uma segunda conclusão", () => {
    const done = run([
      open,
      { type: "call-status", atIso: AT, id: "CH-001", status: "enroute" },
      { type: "call-status", atIso: AT, id: "CH-001", status: "done" },
      { type: "advance", bikeId: "PWX2390", to: "resolved", atIso: AT },
    ]);
    expect(done.calls[0].history.filter((h) => h.status === "done")).toHaveLength(1);
  });
});
