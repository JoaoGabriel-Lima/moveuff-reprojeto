import type { OperationalEvent, StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { faultHypotheses } from "./fault-hypotheses";
import { causeOf, levelOf, type FleetCause, type FleetLevel } from "./fleet-state";
import { readingAgeMs } from "./format";
import { distanceMeters, formatDistance } from "./geo";
import { LONG_IDLE_MIN, LONG_USE_MIN, SPEED_LIMIT_KMH, TEMPERATURE_LIMIT_C } from "./urgency";

export type OccurrenceState = "new" | "acknowledged" | "dispatched" | "resolved";

export const OCCURRENCE_STATES: readonly OccurrenceState[] = ["new", "acknowledged", "dispatched", "resolved"];

export const OCCURRENCE_STATE_LABEL: Record<OccurrenceState, string> = {
  new: "Nova",
  acknowledged: "Reconhecida",
  dispatched: "Chamado aberto",
  resolved: "Resolvida",
};

export type EvidenceTone = "for" | "against" | "neutral";

export interface Evidence {
  tone: EvidenceTone;
  text: string;
}

export interface Hypothesis {
  id: string;
  title: string;
  evidence: Evidence[];
}

export interface Occurrence {
  id: string;
  bikeId: StudyBikeSnapshot["id"];
  level: FleetLevel;
  cause: FleetCause;
  state: OccurrenceState;
  observed: string;
  lastReadingTime: string;
  readingAgeMs: number | null;
  sinceTime: string | null;
  sinceAgeMs: number | null;
  unknown: string[];
  hypotheses: Hypothesis[];
  timeline: OperationalEvent[];
}

export interface OccurrenceContext {
  bikes: readonly StudyBikeSnapshot[];
  stations: readonly StudyStation[];
  events: readonly OperationalEvent[];
  scenarioIso: string;
}

export const NEIGHBOR_RANGE_M = 500;

export const LOW_BATTERY = 20;

function byTimeAscending(events: readonly OperationalEvent[]): OperationalEvent[] {
  return events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => a.event.scenarioTime.localeCompare(b.event.scenarioTime) || a.index - b.index)
    .map(({ event }) => event);
}

export function problemStart(events: readonly OperationalEvent[]): string | null {
  const ordered = byTimeAscending(events);
  let lastRecovery = -1;
  ordered.forEach((event, index) => {
    if (event.severity === "info" && event.kind === "communication") lastRecovery = index;
  });
  const first = ordered.slice(lastRecovery + 1).find((event) => event.severity !== "info");
  return first?.scenarioTime ?? null;
}

const isCommunication = (cause: FleetCause) => cause === "comm-degraded" || cause === "comm-lost" || cause === "comm-lost-long";

function observedText(bike: StudyBikeSnapshot, cause: FleetCause): string {
  const f = bike.facts;
  switch (cause) {
    case "comm-degraded":
    case "comm-lost":
    case "comm-lost-long":
      return "";
    case "battery-low":
      return `Bateria em ${bike.batteryPercent}%, abaixo de ${LOW_BATTERY}%.`;
    case "out-of-area":
      return "A bicicleta está fora da área de operação.";
    case "speed":
      return `Velocidade de ${f?.speedKmh} km/h, acima de ${SPEED_LIMIT_KMH} km/h.`;
    case "battery-removed":
      return "A bateria saiu da bicicleta sem um comando da operação.";
    case "temperature":
      return `Temperatura de ${f?.temperatureC} °C, acima de ${TEMPERATURE_LIMIT_C} °C.`;
    case "hydrogen":
      return "A pressão do tanque de hidrogênio caiu de forma anormal.";
    case "long-use":
      return `Em uso há ${f?.loanMinutes} min (limite de ${LONG_USE_MIN} min).`;
    case "long-idle":
      return `Parada fora da doca há ${f?.idleMinutes} min (limite de ${LONG_IDLE_MIN} min).`;
    case "quick-return":
      return `Devolvida ${f?.returnedAfterSeconds} s depois da retirada.`;
    case "user-report":
      return `Relato pelo app: "${f?.userReport}".`;
    default:
      return `O sistema marcou a bicicleta como "requer atenção". Última leitura às ${bike.lastReadingScenarioTime}.`;
  }
}

const UNKNOWN_BY_CAUSE: Partial<Record<FleetCause, string[]>> = {
  "out-of-area": ["Se foi de propósito", "Para onde vai"],
  speed: ["Se está sendo transportada"],
  "battery-removed": ["Quem retirou a bateria"],
  temperature: ["Se continua subindo"],
  hydrogen: ["Se há vazamento"],
  "long-use": ["Se foi esquecida"],
  "long-idle": ["Se está com defeito"],
  "quick-return": ["Se houve defeito"],
  "user-report": ["Se o problema é real"],
};

function unknownFor(bike: StudyBikeSnapshot, cause: FleetCause): string[] {
  if (isCommunication(cause)) {
    const items = ["Onde está agora"];
    if (bike.actuators) items.push("Se a trava segue fechada");
    return items;
  }
  if (cause === "battery-low") return ["Quanta autonomia resta"];
  return UNKNOWN_BY_CAUSE[cause] ?? ["Qual é o motivo"];
}

function communicationHypotheses(bike: StudyBikeSnapshot, ctx: OccurrenceContext, ageMs: number | null): Hypothesis[] {
  const others = ctx.bikes.filter((b) => b.id !== bike.id);
  const affected = others.filter((b) => b.communication !== "normal");
  const near = others
    .map((other) => ({ other, meters: distanceMeters(bike.geoPosition, other.geoPosition) }))
    .filter(({ meters }) => meters <= NEIGHBOR_RANGE_M)
    .sort((a, b) => a.meters - b.meters);
  const closest = others
    .map((other) => ({ other, meters: distanceMeters(bike.geoPosition, other.geoPosition) }))
    .sort((a, b) => a.meters - b.meters)[0];

  const network: Evidence[] = [];
  if (others.length > 0) {
    if (affected.length === 0) {
      network.push({ tone: "against", text: `As outras ${others.length} bicicletas comunicam normalmente.` });
    } else {
      network.push({ tone: "for", text: `${affected.map((b) => b.label).join(", ")} também está com a comunicação afetada.` });
    }
  }

  const local: Evidence[] = [];
  if (near.length > 0) {
    for (const { other, meters } of near) {
      local.push({
        tone: other.communication === "normal" ? "against" : "for",
        text: `${other.label}, a ${formatDistance(meters)}, ${other.communication === "normal" ? "comunica normalmente" : "também está afetada"}.`,
      });
    }
  } else if (closest) {
    local.push({
      tone: "neutral",
      text: `A bicicleta mais próxima (${closest.other.label}) está a ${formatDistance(closest.meters)}, longe demais para comparar.`,
    });
  }

  const equipment: Evidence[] = [];
  if (ageMs !== null) {
    equipment.push({ tone: "for", text: `Sem leitura nova há ${Math.max(1, Math.round(ageMs / 60_000))} min.` });
  }
  if (bike.satelliteAvailable === true && bike.navigationFailed === false) {
    equipment.push({ tone: "against", text: "Na última leitura, o satélite estava disponível e a navegação sem falha." });
  }

  const battery: Evidence[] = [
    bike.batteryPercent < LOW_BATTERY
      ? { tone: "for", text: `Bateria em ${bike.batteryPercent}%, abaixo de ${LOW_BATTERY}%.` }
      : { tone: "against", text: `Bateria em ${bike.batteryPercent}%, acima de ${LOW_BATTERY}%.` },
  ];

  return [
    { id: "rede", title: "Problema geral de rede", evidence: network },
    { id: "regiao", title: "Sinal fraco nesta região", evidence: local },
    { id: "equipamento", title: "Falha no equipamento da bicicleta", evidence: equipment },
    { id: "bateria", title: "Bateria baixa afetando o equipamento", evidence: battery },
  ].filter((hypothesis) => hypothesis.evidence.length > 0);
}

export function buildOccurrence(bike: StudyBikeSnapshot, ctx: OccurrenceContext): Occurrence | null {
  const level = levelOf(bike);
  if (level === "ok") return null;
  const cause = causeOf(bike);
  const ageMs = readingAgeMs(bike.lastReadingScenarioTime, ctx.scenarioIso);
  const sinceTime = problemStart(ctx.events);
  const timeline = byTimeAscending(ctx.events).reverse();

  return {
    id: `OC-${bike.id}`,
    bikeId: bike.id,
    level,
    cause,
    state: "new",
    observed: observedText(bike, cause),
    lastReadingTime: bike.lastReadingScenarioTime,
    readingAgeMs: ageMs,
    sinceTime,
    sinceAgeMs: sinceTime ? readingAgeMs(sinceTime, ctx.scenarioIso) : null,
    unknown: unknownFor(bike, cause),
    hypotheses: isCommunication(cause) ? communicationHypotheses(bike, ctx, ageMs) : faultHypotheses(bike, cause, ctx.stations),
    timeline,
  };
}

const LEVEL_RANK: Record<FleetLevel, number> = { crit: 0, offline: 1, warn: 2, info: 3, ok: 4 };

export function compareOccurrences(a: Occurrence, b: Occurrence): number {
  return (
    LEVEL_RANK[a.level] - LEVEL_RANK[b.level] ||
    (b.sinceAgeMs ?? -1) - (a.sinceAgeMs ?? -1) ||
    a.bikeId.localeCompare(b.bikeId)
  );
}
