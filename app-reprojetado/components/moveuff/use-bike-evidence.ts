"use client";

import { useEffect, useRef } from "react";
import type { StudyBikeSnapshot } from "@/lib/study/domain";
import { useTelemetry } from "@/providers/telemetry-provider";

export function useBikeEvidence(bike: Pick<StudyBikeSnapshot, "id" | "communication" | "batteryPercent">, source: "panel" | "detail") {
  const { track, enabled } = useTelemetry();
  const emitted = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || emitted.current === bike.id) return;
    emitted.current = bike.id;
    track("bike_opened", `bike-card-${bike.id}`, { source });
    track("semantic_click", "detail-battery", { interaction: "displayed", bikeId: bike.id });
    track("semantic_click", "detail-communication", { interaction: "displayed", bikeId: bike.id });
  }, [bike.id, enabled, source, track]);
}
