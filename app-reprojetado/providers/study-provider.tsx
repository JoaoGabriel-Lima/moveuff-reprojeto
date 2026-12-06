"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { BikeId, ScenarioId, ScenarioVersion, SessionStatus, StudyBikeSnapshot, StudySnapshot, StudyRuntime } from "@/lib/study/domain";
import { chooseScenario, runtimeFor } from "@/lib/study/study-runtime";

interface ParticipantStudyState {
  exists: boolean;
  status: SessionStatus | null;
  scenarioVersion: ScenarioVersion | null;
  telemetryEnabled: boolean;
  serverTime: string;
}

const SESSION_KEY = "moveuff-study-session";
const epochKey = (sessionId: string) => `moveuff-study-epoch:${sessionId}`;

function readStored(key: string, storage: () => Storage) {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string | null, storage: () => Storage) {
  try {
    if (value === null) storage().removeItem(key);
    else storage().setItem(key, value);
  } catch {
  }
}

const local = () => window.localStorage;
const perTab = () => window.sessionStorage;

function scenarioEpochFor(sessionId: string | null) {
  if (!sessionId) return Date.now();
  const stored = Number(readStored(epochKey(sessionId), local));
  if (Number.isFinite(stored) && stored > 0) return stored;
  const now = Date.now();
  writeStored(epochKey(sessionId), String(now), local);
  return now;
}

interface StudyContextValue {
  sessionId: string | null;
  sessionState: ParticipantStudyState | null;
  currentRoute: string;
  selectedBikeId: BikeId | null;
  setSelectedBikeId: (id: BikeId | null) => void;
  snapshot: StudySnapshot;
  scenarioId: ScenarioId;
  runtime: StudyRuntime;
  setScenarioId: (id: ScenarioId) => void;
  getBike: (id: BikeId) => StudyBikeSnapshot | null;
}

const StudyContext = createContext<StudyContextValue | null>(null);

function validUuid(value: string | null): value is string {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));
}

export function StudyProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionState, setSessionState] = useState<ParticipantStudyState | null>(null);
  const [selectedBikeId, setSelectedBikeId] = useState<BikeId | null>(null);
  const [requestedScenario, setRequestedScenario] = useState<ScenarioId | null>(null);
  const [scenarioReady, setScenarioReady] = useState(false);
  const [elapsedScenarioMs, setElapsedScenarioMs] = useState(0);

  useEffect(() => {
    const queryId = new URLSearchParams(window.location.search).get("studySession");
    const tabId = readStored(SESSION_KEY, perTab);
    const browserId = readStored(SESSION_KEY, local);
    const nextId = [queryId, tabId, browserId].find(validUuid) ?? null;
    setSessionId(nextId);
    if (nextId) {
      writeStored(SESSION_KEY, nextId, perTab);
      writeStored(SESSION_KEY, nextId, local);
    }
  }, []);

  useEffect(() => {
    if (!sessionId) {
      setSessionState(null);
      return;
    }
    let active = true;
    const forget = () => {
      writeStored(SESSION_KEY, null, perTab);
      if (readStored(SESSION_KEY, local) === sessionId) writeStored(SESSION_KEY, null, local);
      writeStored(epochKey(sessionId), null, local);
    };
    const load = async () => {
      try {
        const response = await fetch(`/api/study/sessions/${sessionId}/state`, { cache: "no-store" });
        if (!response.ok) return;
        const next = (await response.json()) as ParticipantStudyState;
        if (!active) return;
        setSessionState(next);
        if (!next.exists || next.status === "ended") forget();
      } catch {
      }
    };
    void load();
    const timer = window.setInterval(load, 1_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [sessionId]);

  useEffect(() => {
    const epoch = scenarioEpochFor(sessionId);
    const tick = () => setElapsedScenarioMs(Math.max(0, Date.now() - epoch));
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [sessionId]);

  useEffect(() => {
    try {
      const param = new URLSearchParams(window.location.search).get("cenario");
      if (param === "demo") localStorage.setItem("moveuff-scenario", "fleet-demo");
      if (param === "avaliacao") localStorage.setItem("moveuff-scenario", "round-one-v1");
      if (localStorage.getItem("moveuff-scenario") === "round-one-v1") setRequestedScenario("round-one-v1");
    } catch {
    }
    setScenarioReady(true);
  }, []);

  const scenarioId = scenarioReady
    ? chooseScenario(requestedScenario, { hasSession: Boolean(sessionId), sessionScenario: sessionState?.scenarioVersion ?? null })
    : "round-one-v1";
  const runtime = useMemo(() => runtimeFor(scenarioId), [scenarioId]);
  const setScenarioId = useCallback((id: ScenarioId) => {
    setRequestedScenario(id);
    setSelectedBikeId(null);
    try {
      localStorage.setItem("moveuff-scenario", id);
    } catch {
    }
  }, []);

  const snapshot = useMemo(() => runtime.getSnapshot(elapsedScenarioMs), [runtime, elapsedScenarioMs]);
  const value = useMemo<StudyContextValue>(() => ({
    sessionId,
    sessionState,
    currentRoute: pathname,
    selectedBikeId,
    setSelectedBikeId,
    snapshot,
    scenarioId,
    runtime,
    setScenarioId,
    getBike: (id) => runtime.getBike(id, elapsedScenarioMs),
  }), [elapsedScenarioMs, pathname, runtime, scenarioId, selectedBikeId, sessionId, sessionState, setScenarioId, snapshot]);

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy() {
  const context = useContext(StudyContext);
  if (!context) throw new Error("useStudy deve ser usado dentro de StudyProvider");
  return context;
}

export function useStudySnapshot() {
  return useStudy().snapshot;
}
