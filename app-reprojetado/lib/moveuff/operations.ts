import type { BikeId, StudyGeoPosition } from "@/lib/study/domain";
import { OCCURRENCE_STATE_LABEL, type OccurrenceState } from "./occurrence";
import type { ArchiveReason, ReportArchive } from "./reports";

export type RemoteActionKind = "lock" | "assist-off" | "alarm";

export const REMOTE_ACTION_LABEL: Record<RemoteActionKind, string> = {
  lock: "Travar bicicleta",
  "assist-off": "Desligar assistência",
  alarm: "Acionar alarme",
};

export const SELF_OPERATOR = "self";

export type CallStatus = "open" | "enroute" | "done";

export const CALL_STATUS_LABEL: Record<CallStatus, string> = {
  open: "Aberto",
  enroute: "A caminho",
  done: "Concluído",
};

export interface CallEvent {
  status: CallStatus;
  atIso: string;
  author: string;
}

export interface FieldCall {
  id: string;
  bikeId: BikeId;
  occurrenceId: string | null;
  hypothesisId: string | null;
  hypothesisTitle: string | null;
  evidence: string[];
  position: StudyGeoPosition;
  positionTime: string;
  note: string;
  status: CallStatus;
  createdAtIso: string;
  author: string;
  history: CallEvent[];
}

export interface RemoteCommand {
  id: string;
  bikeId: BikeId;
  kind: RemoteActionKind;
  status: "executed" | "queued" | "canceled";
  atIso: string;
}

export interface Note {
  id: string;
  bikeId: BikeId;
  atIso: string;
  text: string;
  author: string;
  authorId: string;
  deletedAtIso?: string;
}

export interface UserMessage {
  id: string;
  bikeId: BikeId;
  userCode: string;
  text: string;
  atIso: string;
}

export interface LogEntry {
  id: string;
  bikeId: BikeId;
  atIso: string;
  title: string;
  description: string;
  author?: string;
}

export interface OperationsState {
  states: Partial<Record<BikeId, OccurrenceState>>;
  calls: FieldCall[];
  commands: RemoteCommand[];
  notes: Note[];
  messages: UserMessage[];
  reportArchives: Record<string, ReportArchive>;
  log: LogEntry[];
  counters: {
    call: number;
    command: number;
    note: number;
    message: number;
    log: number;
  };
}

export const initialOperations: OperationsState = {
  states: {},
  calls: [],
  commands: [],
  notes: [],
  messages: [],
  reportArchives: {},
  log: [],
  counters: { call: 0, command: 0, note: 0, message: 0, log: 0 },
};

export type OperationsAction =
  | { type: "advance"; bikeId: BikeId; to: OccurrenceState; atIso: string; author?: string }
  | {
      type: "dispatch";
      atIso: string;
      author?: string;
      call: Omit<FieldCall, "id" | "status" | "createdAtIso" | "author" | "history">;
    }
  | {
      type: "command";
      atIso: string;
      author?: string;
      bikeId: BikeId;
      kind: RemoteActionKind;
      deliverable: boolean;
    }
  | { type: "command-cancel"; atIso: string; author?: string; id: string }
  | {
      type: "report-archive";
      atIso: string;
      author?: string;
      id: string;
      bikeId: BikeId;
      reason: ArchiveReason;
    }
  | { type: "note"; atIso: string; author?: string; bikeId: BikeId; text: string }
  | { type: "note-delete"; atIso: string; author?: string; id: string }
  | { type: "note-restore"; atIso: string; author?: string; id: string }
  | { type: "call-status"; atIso: string; author?: string; id: string; status: CallStatus }
  | {
      type: "message";
      atIso: string;
      author?: string;
      bikeId: BikeId;
      userCode: string;
      text: string;
    }
  | { type: "reset" };

export function stateOf(
  state: OperationsState,
  bikeId: BikeId,
): OccurrenceState {
  return state.states[bikeId] ?? "new";
}

const ALLOWED: Record<OccurrenceState, readonly OccurrenceState[]> = {
  new: ["acknowledged", "dispatched"],
  acknowledged: ["dispatched", "resolved"],
  dispatched: ["resolved"],
  resolved: [],
};

export function canAdvance(
  from: OccurrenceState,
  to: OccurrenceState,
): boolean {
  return ALLOWED[from].includes(to);
}

const ARCHIVE_REASON_TEXT: Record<ArchiveReason, string> = {
  solved: "resolvido sem chamado",
  duplicate: "repetido",
  unfounded: "não se confirmou",
};

const pad = (n: number, width = 3) => String(n).padStart(width, "0");

function withLog(
  state: OperationsState,
  bikeId: BikeId,
  atIso: string,
  title: string,
  description: string,
  author?: string,
): OperationsState {
  const next = state.counters.log + 1;
  return {
    ...state,
    counters: { ...state.counters, log: next },
    log: [
      ...state.log,
      { id: `log-${next}`, bikeId, atIso, title, description, ...(author ? { author } : {}) },
    ],
  };
}

const STATE_LOG: Partial<Record<OccurrenceState, [string, string]>> = {
  acknowledged: ["Ocorrência reconhecida", "A operadora assumiu a ocorrência."],
  resolved: ["Ocorrência resolvida", "A operadora encerrou a ocorrência."],
};

export function operationsReducer(
  state: OperationsState,
  action: OperationsAction,
): OperationsState {
  switch (action.type) {
    case "advance": {
      const from = stateOf(state, action.bikeId);
      if (!canAdvance(from, action.to)) return state;
      let next: OperationsState = {
        ...state,
        states: { ...state.states, [action.bikeId]: action.to },
      };
      if (action.to === "resolved") {
        const author = action.author ?? "Operador";
        const closing = next.calls.filter((call) => call.bikeId === action.bikeId && call.status !== "done");
        next = {
          ...next,
          calls: next.calls.map((call) =>
            closing.includes(call)
              ? { ...call, status: "done", history: [...call.history, { status: "done", atIso: action.atIso, author }] }
              : call,
          ),
        };
        for (const call of closing) {
          next = withLog(next, action.bikeId, action.atIso, `Chamado ${call.id}: concluído`, "Concluído ao resolver a ocorrência.", action.author);
        }
      }
      const copy = STATE_LOG[action.to];
      return copy
        ? withLog(next, action.bikeId, action.atIso, copy[0], copy[1], action.author)
        : next;
    }
    case "dispatch": {
      const from = stateOf(state, action.call.bikeId);
      if (!canAdvance(from, "dispatched")) return state;
      const seq = state.counters.call + 1;
      const author = action.author ?? "Operador";
      const call: FieldCall = {
        ...action.call,
        id: `CH-${pad(seq)}`,
        status: "open",
        createdAtIso: action.atIso,
        author,
        history: [{ status: "open", atIso: action.atIso, author }],
      };
      const next: OperationsState = {
        ...state,
        counters: { ...state.counters, call: seq },
        calls: [...state.calls, call],
        states: { ...state.states, [call.bikeId]: "dispatched" },
      };
      return withLog(
        next,
        call.bikeId,
        action.atIso,
        `Chamado ${call.id} aberto`,
        "Enviado à equipe de manutenção.",
        action.author,
      );
    }
    case "command": {
      const seq = state.counters.command + 1;
      const command: RemoteCommand = {
        id: `cmd-${seq}`,
        bikeId: action.bikeId,
        kind: action.kind,
        status: action.deliverable ? "executed" : "queued",
        atIso: action.atIso,
      };
      const next: OperationsState = {
        ...state,
        counters: { ...state.counters, command: seq },
        commands: [...state.commands, command],
      };
      const label = REMOTE_ACTION_LABEL[action.kind];
      return withLog(
        next,
        action.bikeId,
        action.atIso,
        action.deliverable
          ? `${label}: comando executado`
          : `${label}: comando em fila`,
        action.deliverable
          ? "Comando entregue à bicicleta."
          : "A bicicleta não responde. O comando espera até ela voltar a comunicar.",
        action.author,
      );
    }
    case "report-archive": {
      if (state.reportArchives[action.id]) return state;
      const author = action.author ?? "Operador";
      const next: OperationsState = {
        ...state,
        reportArchives: {
          ...state.reportArchives,
          [action.id]: { atIso: action.atIso, author, reason: action.reason },
        },
      };
      return withLog(
        next,
        action.bikeId,
        action.atIso,
        `Relato ${action.id} arquivado`,
        `Motivo: ${ARCHIVE_REASON_TEXT[action.reason]}.`,
        action.author,
      );
    }
    case "command-cancel": {
      const command = state.commands.find((c) => c.id === action.id);
      if (!command || command.status !== "queued") return state;
      const next: OperationsState = {
        ...state,
        commands: state.commands.map((c) =>
          c.id === command.id ? { ...c, status: "canceled" } : c,
        ),
      };
      return withLog(
        next,
        command.bikeId,
        action.atIso,
        `${REMOTE_ACTION_LABEL[command.kind]}: comando cancelado`,
        "Retirado da fila antes de a bicicleta voltar a comunicar.",
        action.author,
      );
    }
    case "call-status": {
      const call = state.calls.find((c) => c.id === action.id);
      const order: CallStatus[] = ["open", "enroute", "done"];
      if (
        !call ||
        order.indexOf(action.status) !== order.indexOf(call.status) + 1
      )
        return state;
      const next: OperationsState = {
        ...state,
        calls: state.calls.map((c) =>
          c.id === call.id
            ? {
                ...c,
                status: action.status,
                history: [...c.history, { status: action.status, atIso: action.atIso, author: action.author ?? "Operador" }],
              }
            : c,
        ),
      };
      return withLog(
        next,
        call.bikeId,
        action.atIso,
        `Chamado ${call.id}: ${CALL_STATUS_LABEL[action.status].toLowerCase()}`,
        "Atualização da equipe de manutenção.",
        action.author,
      );
    }
    case "message": {
      const text = action.text.trim();
      if (!text) return state;
      const seq = state.counters.message + 1;
      const next: OperationsState = {
        ...state,
        counters: { ...state.counters, message: seq },
        messages: [
          ...state.messages,
          {
            id: `msg-${seq}`,
            bikeId: action.bikeId,
            userCode: action.userCode,
            text,
            atIso: action.atIso,
          },
        ],
      };
      return withLog(
        next,
        action.bikeId,
        action.atIso,
        `Mensagem enviada ao usuário ${action.userCode}`,
        "Notificação pelo app",
        action.author,
      );
    }
    case "reset":
      return initialOperations;
    case "note": {
      const text = action.text.trim();
      if (!text) return state;
      const seq = state.counters.note + 1;
      const next: OperationsState = {
        ...state,
        counters: { ...state.counters, note: seq },
        notes: [
          ...state.notes,
          {
            id: `note-${seq}`,
            bikeId: action.bikeId,
            atIso: action.atIso,
            text,
            author: action.author ?? "Operador",
            authorId: SELF_OPERATOR,
          },
        ],
      };
      return withLog(
        next,
        action.bikeId,
        action.atIso,
        "Observação registrada",
        text,
        action.author,
      );
    }
    case "note-delete": {
      const note = state.notes.find((n) => n.id === action.id);
      if (!note || note.deletedAtIso || note.authorId !== SELF_OPERATOR) return state;
      const next: OperationsState = {
        ...state,
        notes: state.notes.map((n) => (n.id === note.id ? { ...n, deletedAtIso: action.atIso } : n)),
      };
      return withLog(next, note.bikeId, action.atIso, "Observação removida", note.text, action.author);
    }
    case "note-restore": {
      const note = state.notes.find((n) => n.id === action.id);
      if (!note || !note.deletedAtIso) return state;
      const next: OperationsState = {
        ...state,
        notes: state.notes.map((n) => {
          if (n.id !== note.id) return n;
          const { deletedAtIso: _removed, ...kept } = n;
          return kept;
        }),
      };
      return withLog(next, note.bikeId, action.atIso, "Observação restaurada", note.text, action.author);
    }
  }
}

export interface RemoteEffects {
  locked: boolean;
  assistOff: boolean;
  alarm: boolean;
}

export function remoteEffects(
  state: OperationsState,
  bikeId: BikeId,
): RemoteEffects {
  const effects: RemoteEffects = {
    locked: false,
    assistOff: false,
    alarm: false,
  };
  for (const command of state.commands) {
    if (command.bikeId !== bikeId || command.status !== "executed") continue;
    if (command.kind === "lock") effects.locked = true;
    if (command.kind === "assist-off") effects.assistOff = true;
    if (command.kind === "alarm") effects.alarm = true;
  }
  return effects;
}

export function stateText(state: OperationsState, bikeId: BikeId): string {
  const current = stateOf(state, bikeId);
  const call = [...state.calls].reverse().find((c) => c.bikeId === bikeId);
  return call && current === "dispatched"
    ? `${OCCURRENCE_STATE_LABEL[current]} · ${call.id}`
    : OCCURRENCE_STATE_LABEL[current];
}
