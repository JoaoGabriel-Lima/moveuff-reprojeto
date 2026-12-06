"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useStudy } from "./study-provider";
import type { BikeId } from "@/lib/study/domain";
import { MAX_POINTER_DT_MS, type PointerSample, type StudyEventKind } from "@/lib/study/event-schema";
import { routeTargetFor } from "@/lib/moveuff/routes";
import { TelemetryClient, pointerChunkFromSamples } from "@/lib/study/telemetry-client";

interface TelemetryContextValue {
  enabled: boolean;
  track: (kind: StudyEventKind, targetId?: string, payload?: Record<string, unknown>) => void;
  markSelectedBike: (id: string | null) => void;
  pendingCounts: { pendingEventCount: number; pendingPointerChunkCount: number };
}

const TelemetryContext = createContext<TelemetryContextValue | null>(null);

export function TelemetryProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const { sessionId, sessionState, currentRoute, selectedBikeId, setSelectedBikeId } = useStudy();
  const [pendingCounts, setPendingCounts] = useState({ pendingEventCount: 0, pendingPointerChunkCount: 0 });
  const clientRef = useRef<TelemetryClient | null>(null);
  const samplesRef = useRef<PointerSample[]>([]);
  const pointerWriteRef = useRef<Promise<void>>(Promise.resolve());
  const lastPointerSampleMs = useRef(0);
  const visibleSince = useRef<number | null>(null);
  const closingHeartbeatKey = useRef<string | null>(null);
  const currentRouteRef = useRef(currentRoute);
  const enabled = Boolean(sessionId && sessionState?.telemetryEnabled && sessionState.status === "running");

  useEffect(() => {
    currentRouteRef.current = currentRoute;
  }, [currentRoute]);

  useEffect(() => {
    if (!enabled || !sessionId) {
      clientRef.current?.stop();
      setPendingCounts({ pendingEventCount: 0, pendingPointerChunkCount: 0 });
      return;
    }
    const client = new TelemetryClient(sessionId);
    clientRef.current = client;
    client.start();
    const initialVisibility = document.visibilityState;
    visibleSince.current = initialVisibility === "visible" ? performance.now() : null;
    void client.track("visibility_changed", currentRouteRef.current, undefined, { visibility: initialVisibility });
    return () => {
      const visibleDurationMs = visibleSince.current === null
        ? null
        : Math.max(0, performance.now() - visibleSince.current);
      visibleSince.current = null;
      client.stop();
      if (visibleDurationMs === null) {
        void client.flushOnPageHide();
      } else {
        void client.track("visibility_changed", currentRouteRef.current, undefined, {
          visibility: "hidden",
          visibleDurationMs,
        }).finally(() => client.flushOnPageHide());
      }
    };
  }, [enabled, sessionId]);

  useEffect(() => {
    if (!sessionId || sessionState?.status !== "closing") return;
    const key = `${sessionId}:closing`;
    if (closingHeartbeatKey.current === key) return;
    const client = clientRef.current;
    if (!client) return;
    closingHeartbeatKey.current = key;
    void (async () => {
      await client.flush();
      await client.sendHeartbeat({
        route: currentRoute,
        selectedBikeId,
        visibility: document.visibilityState === "visible" ? "visible" : "hidden",
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        clientWallTimeIso: new Date().toISOString(),
      });
      setPendingCounts(await client.pendingCounts());
    })();
  }, [currentRoute, selectedBikeId, sessionId, sessionState?.status]);

  const track = useCallback((kind: StudyEventKind, targetId?: string, payload: Record<string, unknown> = {}) => {
    const client = clientRef.current;
    if (!client || !enabled) return;
    void client.track(kind, currentRoute, targetId, payload);
  }, [currentRoute, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const routeTarget = routeTargetFor(currentRoute);
    track("route_viewed", routeTarget);
    return () => track("route_left", undefined, { route: currentRoute });
  }, [currentRoute, enabled, track]);

  useEffect(() => {
    if (!enabled) return;
    const onDocumentClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("[data-study-id]") : null;
      const targetId = target?.getAttribute("data-study-id") ?? "";
      if (!target || targetId.startsWith("route-")) {
        track("unclassified_click", undefined, { source: "document" });
      }
    };
    window.addEventListener("click", onDocumentClick, true);
    return () => window.removeEventListener("click", onDocumentClick, true);
  }, [enabled, track]);

  useEffect(() => {
    if (!enabled) return;
    const onVisibility = () => {
      const now = performance.now();
      const wasVisible = visibleSince.current !== null;
      const visibleDurationMs = wasVisible && visibleSince.current !== null ? Math.max(0, now - visibleSince.current) : 0;
      visibleSince.current = document.visibilityState === "visible" ? now : null;
      track("visibility_changed", undefined, { visibility: document.visibilityState, visibleDurationMs });
    };
    const onFocus = () => track("window_focus_changed", undefined, { focused: true });
    const onBlur = () => track("window_focus_changed", undefined, { focused: false });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);
    visibleSince.current = document.visibilityState === "visible" ? performance.now() : null;
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
    };
  }, [enabled, track]);

  useEffect(() => {
    if (!enabled) return;
    let frameId: number | null = null;
    let latestPointer: { clientX: number; clientY: number; targetId?: string } | null = null;
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || document.visibilityState !== "visible") return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-study-id]") : null;
      latestPointer = { clientX: event.clientX, clientY: event.clientY, targetId: target?.dataset.studyId };
      if (frameId !== null) return;
      frameId = window.requestAnimationFrame(sampleLatestPointer);
    };
    const flushTimer = window.setInterval(flushPointerSamples, 5_000);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onPointerVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearInterval(flushTimer);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onPointerVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = null;
      latestPointer = null;
      flushPointerSamples(true);
      void pointerWriteRef.current.then(() => clientRef.current?.flushOnPageHide());
    };

    function sampleLatestPointer() {
      frameId = null;
      const pointer = latestPointer;
      latestPointer = null;
      if (!pointer || document.visibilityState !== "visible") return;
      const now = performance.now();
      if (now - lastPointerSampleMs.current < 100) return;
      samplesRef.current.push({
        dtMs: lastPointerSampleMs.current ? Math.min(MAX_POINTER_DT_MS, now - lastPointerSampleMs.current) : 0,
        xNormalized: Math.min(1, Math.max(0, pointer.clientX / Math.max(1, window.innerWidth))),
        yNormalized: Math.min(1, Math.max(0, pointer.clientY / Math.max(1, window.innerHeight))),
        scrollX: window.scrollX,
        scrollY: window.scrollY,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        targetId: pointer.targetId,
      });
      lastPointerSampleMs.current = now;
      if (samplesRef.current.length >= 50) flushPointerSamples();
    }

    function onPageHide() {
      flushPointerSamples(true);
      void pointerWriteRef.current.then(() => clientRef.current?.flushOnPageHide());
    }

    function onPointerVisibilityChange() {
      if (document.visibilityState !== "visible") flushPointerSamples(true);
    }

    function flushPointerSamples(force = false) {
      const client = clientRef.current;
      if (!client || !sessionId || !samplesRef.current.length || (!force && document.visibilityState !== "visible")) return;
      const chunk = pointerChunkFromSamples({ sessionId, clientInstanceId: client.clientId, route: currentRoute, samples: samplesRef.current.splice(0) });
      if (chunk) {
        pointerWriteRef.current = pointerWriteRef.current
          .then(() => client.enqueuePointerChunk(chunk))
          .catch(() => undefined);
      }
    }
  }, [currentRoute, enabled, sessionId]);

  useEffect(() => {
    if (!enabled) return;
    const client = clientRef.current;
    if (!client) return;
    const send = async () => {
      await client.sendHeartbeat({
        route: currentRoute,
        selectedBikeId,
        visibility: document.visibilityState === "visible" ? "visible" : "hidden",
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        clientWallTimeIso: new Date().toISOString(),
      });
      setPendingCounts(await client.pendingCounts());
    };
    void send();
    const timer = window.setInterval(send, 2_000);
    return () => window.clearInterval(timer);
  }, [currentRoute, enabled, selectedBikeId]);

  useEffect(() => {
    if (!enabled) return;
    const onError = () => track("client_error", undefined, { source: "window" });
    const onRejection = () => track("unhandled_rejection", undefined, { source: "window" });
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, [enabled, track]);

  const value = useMemo<TelemetryContextValue>(() => ({
    enabled,
    track,
    markSelectedBike: (id: BikeId | null) => setSelectedBikeId(id),
    pendingCounts,
  }), [enabled, pendingCounts, setSelectedBikeId, track]);
  return <TelemetryContext.Provider value={value}>{children}</TelemetryContext.Provider>;
}

export function useTelemetry() {
  const context = useContext(TelemetryContext);
  if (!context) throw new Error("useTelemetry deve ser usado dentro de TelemetryProvider");
  return context;
}
