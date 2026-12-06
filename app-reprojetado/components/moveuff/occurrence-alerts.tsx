"use client";

import { play } from "cuelume";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/base/toast/toast";
import { newAlerts, type NewAlert } from "@/lib/moveuff/alert-sound";
import { CAUSE_LABEL, causeOf, levelOf, type FleetLevel } from "@/lib/moveuff/fleet-state";
import { buildOccurrence } from "@/lib/moveuff/occurrence";
import { stateOf } from "@/lib/moveuff/operations";
import type { BikeId, StudyBikeSnapshot } from "@/lib/study/domain";
import { useStudy } from "@/providers/study-provider";
import { useOperations } from "./operations-provider";
import { usePreferences } from "./preferences-provider";

const SOUND_COOLDOWN_MS = 5000;

function useOpenOccurrenceLevels(): Map<string, FleetLevel> {
  const { runtime, snapshot } = useStudy();
  const { state } = useOperations();
  const levels = new Map<string, FleetLevel>();
  for (const bike of snapshot.bikes) {
    const occurrence = buildOccurrence(bike, {
      bikes: snapshot.bikes,
      stations: snapshot.stations,
      events: runtime.getBikeEvents(bike.id),
      scenarioIso: snapshot.scenarioTime,
    });
    if (occurrence && stateOf(state, bike.id) !== "resolved") levels.set(bike.id, levelOf(bike));
  }
  return levels;
}

function describe(alerts: NewAlert[], bikes: readonly StudyBikeSnapshot[]) {
  const labelOf = (id: string) => bikes.find((b) => b.id === id)?.label ?? id;
  if (alerts.length === 1) {
    const bike = bikes.find((b) => b.id === alerts[0].id);
    const critical = alerts[0].level === "crit";
    return {
      title: critical ? "Nova ocorrência crítica" : "Nova ocorrência",
      description: bike ? `${bike.label} · ${CAUSE_LABEL[causeOf(bike)]}` : labelOf(alerts[0].id),
    };
  }
  const names = alerts.slice(0, 3).map((a) => labelOf(a.id));
  const rest = alerts.length - names.length;
  return {
    title: `${alerts.length} ocorrências novas`,
    description: rest > 0 ? `${names.join(", ")} e mais ${rest}` : names.join(", "),
  };
}

export function OccurrenceAlerts() {
  const { prefs } = usePreferences();
  const { snapshot, sessionId, setSelectedBikeId } = useStudy();
  const router = useRouter();
  const levels = useOpenOccurrenceLevels();
  const known = useRef<Map<string, FleetLevel> | null>(null);
  const lastSoundAt = useRef(0);
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const alerts = newAlerts(known.current, levels);
    known.current = levels;
    if (alerts.length === 0) return;

    const critical = alerts[0].level === "crit";
    const now = Date.now();
    if (prefs.alertSound && now - lastSoundAt.current >= SOUND_COOLDOWN_MS) {
      lastSoundAt.current = now;
      if (critical) play("attention");
      else play("warning", { emphasis: "subtle" });
    }

    const { title, description } = describe(alerts, snapshot.bikes);
    if (!prefs.toasts) {
      setAnnouncement(`${title}: ${description}`);
      return;
    }
    const open = () => {
      if (alerts.length === 1) setSelectedBikeId(alerts[0].id as BikeId);
      router.push(`/operacao${sessionId ? `?studySession=${sessionId}` : ""}`);
    };
    toast(title, {
      description,
      status: critical ? "error" : "information",
      duration: 10000,
      actions: [{ label: alerts.length === 1 ? "Ver ocorrência" : "Ver fila", onClick: open }],
    });
  }, [levels, prefs.alertSound, prefs.toasts, snapshot.bikes, setSelectedBikeId, router, sessionId]);

  return (
    <div role="status" className="sr-only">
      {announcement}
    </div>
  );
}
