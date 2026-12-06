import type { BikeFacts, StudyBike } from "@/lib/study/domain";
import { readingAgeMs } from "./format";

export type UrgencyLevel = "crit" | "warn" | "info";

export interface UrgencyContext {
  nowIso: string;
  docked: boolean;
  moving: boolean;
}

type BikeInput = Pick<StudyBike, "batteryPercent" | "communication"> & { facts?: BikeFacts };

export interface UrgencyRule {
  id: string;
  name: string;
  level: UrgencyLevel;
  condition: string;
  threshold: string;
  origin: readonly string[];
  test: (bike: BikeInput, ctx: UrgencyContext) => boolean;
}

export const NO_COMM_CRITICAL_MIN = 15;
export const SPEED_LIMIT_KMH = 35;
export const TEMPERATURE_LIMIT_C = 60;
export const LONG_USE_MIN = 180;
export const LONG_IDLE_MIN = 45;
export const LOW_BATTERY_IN_USE = 20;
export const QUICK_RETURN_SECONDS = 60;

export const URGENCY_RULES: readonly UrgencyRule[] = [
  {
    id: "out-of-area",
    name: "Fora da área de operação",
    level: "crit",
    condition: "A bicicleta está fora da área de operação.",
    threshold: "Sem limite numérico",
    origin: ["P03", "P04", "P07"],
    test: (b) => b.facts?.outsideArea === true,
  },
  {
    id: "speed",
    name: "Velocidade incompatível",
    level: "crit",
    condition: "A velocidade é de veículo, não de bicicleta.",
    threshold: `${SPEED_LIMIT_KMH} km/h ou mais`,
    origin: ["P04"],
    test: (b) => (b.facts?.speedKmh ?? 0) >= SPEED_LIMIT_KMH,
  },
  {
    id: "battery-removed",
    name: "Bateria removida sem comando",
    level: "crit",
    condition: "A bateria saiu da bicicleta sem um comando da operação.",
    threshold: "Sem limite numérico",
    origin: ["P04", "P08"],
    test: (b) => b.facts?.batteryRemoved === true,
  },
  {
    id: "temperature",
    name: "Temperatura acima do limite",
    level: "crit",
    condition: "A temperatura da bateria ou da célula passou do limite.",
    threshold: `${TEMPERATURE_LIMIT_C} °C ou mais`,
    origin: ["P06", "P08"],
    test: (b) => (b.facts?.temperatureC ?? 0) >= TEMPERATURE_LIMIT_C,
  },
  {
    id: "hydrogen",
    name: "Queda de pressão do hidrogênio",
    level: "crit",
    condition: "A pressão do tanque de hidrogênio caiu de forma anormal.",
    threshold: "Sem limite numérico",
    origin: ["P06", "P08"],
    test: (b) => b.facts?.hydrogenPressureDrop === true,
  },
  {
    id: "comm-lost-long",
    name: "Sem comunicação há muito tempo, fora da estação",
    level: "crit",
    condition: "A bicicleta não comunica há mais tempo que o limite e não está numa estação.",
    threshold: `Mais de ${NO_COMM_CRITICAL_MIN} min`,
    origin: ["P03", "P04"],
    test: (b, ctx) => {
      if (b.communication === "normal" || ctx.docked || !b.facts?.noCommSince) return false;
      const age = readingAgeMs(b.facts.noCommSince, ctx.nowIso);
      return age !== null && age > NO_COMM_CRITICAL_MIN * 60_000;
    },
  },
  {
    id: "comm-degraded",
    name: "Comunicação degradada",
    level: "warn",
    condition: "A comunicação está degradada ou foi perdida há pouco tempo.",
    threshold: `Até ${NO_COMM_CRITICAL_MIN} min, depois vira crítico fora da estação`,
    origin: ["P03", "P04", "P07"],
    test: (b) => b.communication !== "normal",
  },
  {
    id: "battery-low-in-use",
    name: "Bateria esgotando em uso",
    level: "warn",
    condition: "A bateria está baixa com a bicicleta em uso.",
    threshold: `Abaixo de ${LOW_BATTERY_IN_USE}%`,
    origin: ["P05", "P06"],
    test: (b, ctx) => ctx.moving && b.batteryPercent < LOW_BATTERY_IN_USE,
  },
  {
    id: "long-use",
    name: "Uso muito longo",
    level: "warn",
    condition: "A bicicleta está em uso há muito tempo.",
    threshold: `Mais de ${LONG_USE_MIN} min`,
    origin: ["P05"],
    test: (b) => (b.facts?.loanMinutes ?? 0) > LONG_USE_MIN,
  },
  {
    id: "long-idle",
    name: "Parada longa fora da doca",
    level: "warn",
    condition: "A bicicleta está parada fora de uma doca há muito tempo.",
    threshold: `Mais de ${LONG_IDLE_MIN} min`,
    origin: ["P03", "P05"],
    test: (b, ctx) => !ctx.docked && (b.facts?.idleMinutes ?? 0) > LONG_IDLE_MIN,
  },
  {
    id: "quick-return",
    name: "Devolução logo após a retirada",
    level: "info",
    condition: "A bicicleta foi devolvida quase em seguida à retirada.",
    threshold: `Menos de ${QUICK_RETURN_SECONDS} s`,
    origin: ["P05"],
    test: (b) => b.facts?.returnedAfterSeconds !== undefined && b.facts.returnedAfterSeconds < QUICK_RETURN_SECONDS,
  },
  {
    id: "user-report",
    name: "Relato de usuário",
    level: "info",
    condition: "Um usuário relatou um problema pelo app, sem indicar risco.",
    threshold: "Sem limite numérico",
    origin: ["P03", "P08", "P09"],
    test: (b) => Boolean(b.facts?.userReport),
  },
];

const RANK: Record<UrgencyLevel, number> = { crit: 0, warn: 1, info: 2 };

export function evaluateUrgency(bike: BikeInput, ctx: UrgencyContext): { rule: string; level: UrgencyLevel } | null {
  let best: UrgencyRule | null = null;
  for (const rule of URGENCY_RULES) {
    if (!rule.test(bike, ctx)) continue;
    if (!best || RANK[rule.level] < RANK[best.level]) best = rule;
  }
  return best ? { rule: best.id, level: best.level } : null;
}

export function ruleById(id: string): UrgencyRule | undefined {
  return URGENCY_RULES.find((rule) => rule.id === id);
}
