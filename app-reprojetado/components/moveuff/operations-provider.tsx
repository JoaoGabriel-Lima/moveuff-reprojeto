"use client";

import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from "react";
import {
  initialOperations,
  type CallStatus,
  operationsReducer,
  type FieldCall,
  type OperationsState,
  type RemoteActionKind,
} from "@/lib/moveuff/operations";
import type { OccurrenceState } from "@/lib/moveuff/occurrence";
import type { ArchiveReason } from "@/lib/moveuff/reports";
import type { BikeId, StudyBikeSnapshot } from "@/lib/study/domain";
import { useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";
import { usePreferences } from "./preferences-provider";

interface OperationsContextValue {
  state: OperationsState;
  advance: (bikeId: BikeId, to: OccurrenceState) => void;
  dispatchCall: (call: Omit<FieldCall, "id" | "status" | "createdAtIso" | "author" | "history">) => void;
  runCommand: (bike: StudyBikeSnapshot, kind: RemoteActionKind) => "executed" | "queued";
  cancelCommand: (id: string, bikeId: BikeId) => void;
  archiveReport: (id: string, bikeId: BikeId, reason: ArchiveReason) => void;
  addNote: (bikeId: BikeId, text: string) => void;
  deleteNote: (id: string) => void;
  restoreNote: (id: string) => void;
  advanceCall: (id: string, status: CallStatus) => void;
  sendMessage: (bikeId: BikeId, userCode: string, text: string) => void;
  reset: () => void;
}

const OperationsContext = createContext<OperationsContextValue | null>(null);

export function OperationsProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [state, dispatch] = useReducer(operationsReducer, initialOperations);
  const { scenarioTime } = useStudySnapshot();
  const { track } = useTelemetry();
  const { prefs } = usePreferences();
  const author = prefs.operatorName.trim() || "Operador";

  const advance = useCallback<OperationsContextValue["advance"]>(
    (bikeId, to) => {
      dispatch({ type: "advance", bikeId, to, atIso: scenarioTime, author });
      track("action_attempted", `occurrence-${to}`, { bikeId, action: `occurrence_${to}` });
    },
    [scenarioTime, track, author],
  );

  const dispatchCall = useCallback<OperationsContextValue["dispatchCall"]>(
    (call) => {
      dispatch({ type: "dispatch", atIso: scenarioTime, author, call });
      track("action_attempted", "field-call-create", {
        bikeId: call.bikeId,
        action: "field_call",
        hypothesis: call.hypothesisId,
      });
    },
    [scenarioTime, track, author],
  );

  const runCommand = useCallback<OperationsContextValue["runCommand"]>(
    (bike, kind) => {
      const deliverable = bike.communication === "normal";
      dispatch({ type: "command", atIso: scenarioTime, author, bikeId: bike.id, kind, deliverable });
      track("action_attempted", `remote-${kind}`, { bikeId: bike.id, action: `remote_${kind}`, deliverable });
      return deliverable ? "executed" : "queued";
    },
    [scenarioTime, track, author],
  );

  const cancelCommand = useCallback<OperationsContextValue["cancelCommand"]>(
    (id, bikeId) => {
      dispatch({ type: "command-cancel", atIso: scenarioTime, author, id });
      track("action_attempted", "remote-cancel", { bikeId, action: "remote_cancel", id });
    },
    [scenarioTime, track, author],
  );

  const archiveReport = useCallback<OperationsContextValue["archiveReport"]>(
    (id, bikeId, reason) => {
      dispatch({ type: "report-archive", atIso: scenarioTime, author, id, bikeId, reason });
      track("action_attempted", "report-archive", { bikeId, action: "report_archive", id, reason });
    },
    [scenarioTime, track, author],
  );

  const addNote = useCallback<OperationsContextValue["addNote"]>(
    (bikeId, text) => {
      dispatch({ type: "note", atIso: scenarioTime, author, bikeId, text });
      track("action_attempted", "bike-note-add", { bikeId, action: "note_add", length: text.trim().length });
    },
    [scenarioTime, track, author],
  );

  const deleteNote = useCallback<OperationsContextValue["deleteNote"]>(
    (id) => {
      dispatch({ type: "note-delete", atIso: scenarioTime, author, id });
      track("action_attempted", "bike-note-delete", { action: "note_delete", id });
    },
    [scenarioTime, track, author],
  );

  const restoreNote = useCallback<OperationsContextValue["restoreNote"]>(
    (id) => {
      dispatch({ type: "note-restore", atIso: scenarioTime, author, id });
      track("action_attempted", "bike-note-restore", { action: "note_restore", id });
    },
    [scenarioTime, track, author],
  );

  const advanceCall = useCallback<OperationsContextValue["advanceCall"]>(
    (id, status) => {
      dispatch({ type: "call-status", atIso: scenarioTime, author, id, status });
      track("action_attempted", `field-call-${status}`, { action: "field_call_status", id });
    },
    [scenarioTime, track, author],
  );

  const sendMessage = useCallback<OperationsContextValue["sendMessage"]>(
    (bikeId, userCode, text) => {
      dispatch({ type: "message", atIso: scenarioTime, author, bikeId, userCode, text });
      track("action_attempted", "user-message-send", { bikeId, action: "user_message", length: text.trim().length });
    },
    [scenarioTime, track, author],
  );

  const reset = useCallback(() => dispatch({ type: "reset" }), []);

  const value = useMemo(
    () => ({ state, advance, dispatchCall, runCommand, cancelCommand, archiveReport, addNote, deleteNote, restoreNote, advanceCall, sendMessage, reset }),
    [state, advance, dispatchCall, runCommand, cancelCommand, archiveReport, addNote, deleteNote, restoreNote, advanceCall, sendMessage, reset],
  );
  return <OperationsContext.Provider value={value}>{children}</OperationsContext.Provider>;
}

export function useOperations(): OperationsContextValue {
  const ctx = useContext(OperationsContext);
  if (!ctx) throw new Error("useOperations deve ser usado dentro de OperationsProvider");
  return ctx;
}
