import type { FleetLevel } from "./fleet-state";

const RANK: Record<FleetLevel, number> = { crit: 0, offline: 1, warn: 2, info: 3, ok: 4 };

export type OpenLevels = ReadonlyMap<string, FleetLevel>;

export interface NewAlert {
  id: string;
  level: FleetLevel;
}

export function newAlerts(before: OpenLevels | null, now: OpenLevels): NewAlert[] {
  if (before === null) return [];
  const alerts: NewAlert[] = [];
  for (const [id, level] of now) {
    if (level === "info" || level === "ok") continue;
    const previous = before.get(id);
    const isNew = previous === undefined;
    const becameCritical = previous !== undefined && previous !== "crit" && level === "crit";
    if (isNew || becameCritical) alerts.push({ id, level });
  }
  return alerts.sort((a, b) => RANK[a.level] - RANK[b.level]);
}

export function newAlertLevel(before: OpenLevels | null, now: OpenLevels): FleetLevel | null {
  return newAlerts(before, now)[0]?.level ?? null;
}
