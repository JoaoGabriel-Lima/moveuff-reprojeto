import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";

export type FleetLevel = "ok" | "warn" | "crit" | "info" | "offline";

export const LEVEL_LABEL: Record<FleetLevel, string> = {
  ok: "Normal",
  warn: "Atenção",
  crit: "Crítico",
  info: "Informativo",
  offline: "Sem comunicação",
};

type BikeLike = Pick<StudyBikeSnapshot, "status" | "communication"> & Partial<Pick<StudyBikeSnapshot, "urgency">>;

export function levelOf(bike: BikeLike): FleetLevel {
  if (bike.urgency?.level === "crit") return "crit";
  if (bike.communication === "lost" || bike.status === "offline") return "offline";
  if (bike.communication === "degraded" || bike.status === "attention" || bike.urgency?.level === "warn") return "warn";
  if (bike.urgency?.level === "info") return "info";
  return "ok";
}

export type FleetFilter = "all" | "inUse" | "docked" | "attention" | "offline";

export interface FleetCounts {
  inUse: number;
  docked: number;
  attention: number;
  offline: number;
}

type CountableBike = BikeLike & Pick<StudyBikeSnapshot, "id" | "route">;

export function categoryOf(
  bike: CountableBike,
  stations: readonly Pick<StudyStation, "docks">[],
): Exclude<FleetFilter, "all"> {
  const level = levelOf(bike);
  if (level === "offline") return "offline";
  if (level !== "ok" && level !== "info") return "attention";
  if (bike.route && bike.route.length > 1) return "inUse";
  const docked = stations.some((station) =>
    station.docks.some((dock) => dock.bikeId === bike.id && dock.occupied),
  );
  return docked ? "docked" : "inUse";
}

export function countFleet(
  bikes: readonly CountableBike[],
  stations: readonly Pick<StudyStation, "docks">[],
): FleetCounts {
  const counts: FleetCounts = { inUse: 0, docked: 0, attention: 0, offline: 0 };
  for (const bike of bikes) counts[categoryOf(bike, stations)] += 1;
  return counts;
}

export function matchesFilter(
  filter: FleetFilter,
  bike: CountableBike,
  stations: readonly Pick<StudyStation, "docks">[],
): boolean {
  return filter === "all" || categoryOf(bike, stations) === filter;
}

export type FleetCause =
  | "none"
  | "comm-degraded"
  | "comm-lost"
  | "comm-lost-long"
  | "battery-low"
  | "out-of-area"
  | "speed"
  | "battery-removed"
  | "temperature"
  | "hydrogen"
  | "long-use"
  | "long-idle"
  | "quick-return"
  | "user-report"
  | "generic";

export const CAUSE_LABEL: Record<FleetCause, string> = {
  none: "Em operação",
  "comm-degraded": "Comunicação degradada",
  "comm-lost": "Sem comunicação",
  "comm-lost-long": "Sem comunicação há muito tempo",
  "battery-low": "Bateria baixa",
  "out-of-area": "Fora da área de operação",
  speed: "Velocidade incompatível",
  "battery-removed": "Bateria removida sem comando",
  temperature: "Temperatura acima do limite",
  hydrogen: "Queda de pressão do hidrogênio",
  "long-use": "Uso muito longo",
  "long-idle": "Parada longa fora da doca",
  "quick-return": "Devolução logo após a retirada",
  "user-report": "Relato de usuário",
  generic: "Requer atenção",
};

export const LOW_BATTERY_PERCENT = 20;

const RULE_CAUSE: Record<string, FleetCause> = {
  "out-of-area": "out-of-area",
  speed: "speed",
  "battery-removed": "battery-removed",
  temperature: "temperature",
  hydrogen: "hydrogen",
  "comm-lost-long": "comm-lost-long",
  "battery-low-in-use": "battery-low",
  "long-use": "long-use",
  "long-idle": "long-idle",
  "quick-return": "quick-return",
  "user-report": "user-report",
};

export function causeOf(bike: BikeLike & Pick<StudyBikeSnapshot, "batteryPercent">): FleetCause {
  const fromRule = bike.urgency ? RULE_CAUSE[bike.urgency.rule] : undefined;
  if (fromRule) return fromRule;
  if (bike.communication === "lost") return "comm-lost";
  if (bike.communication === "degraded") return "comm-degraded";
  if (bike.batteryPercent < LOW_BATTERY_PERCENT && levelOf(bike) !== "ok") return "battery-low";
  if (levelOf(bike) !== "ok") return "generic";
  return "none";
}
