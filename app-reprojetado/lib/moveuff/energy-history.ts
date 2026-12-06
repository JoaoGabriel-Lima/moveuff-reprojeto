import { SCENARIO_UTC_OFFSET_MIN } from "./format";

export type HistoryRange = "6h" | "24h" | "7d" | "30d";
export type HistoryTab = HistoryRange | "custom";

export const HISTORY_RANGES: Record<HistoryRange, { label: string; minutes: number }> = {
  "6h": { label: "6 h", minutes: 6 * 60 },
  "24h": { label: "24 h", minutes: 24 * 60 },
  "7d": { label: "7 dias", minutes: 7 * 24 * 60 },
  "30d": { label: "30 dias", minutes: 30 * 24 * 60 },
};

export const HISTORY_DAYS = 365;

export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;
const OFFSET = SCENARIO_UTC_OFFSET_MIN * MINUTE;
const RECENT_MINUTES = 90;

const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const pad = (n: number) => String(n).padStart(2, "0");

function local(ms: number) {
  const d = new Date(ms + OFFSET);
  return { hours: d.getUTCHours() + d.getUTCMinutes() / 60, minuteOfDay: d.getUTCHours() * 60 + d.getUTCMinutes(), day: d.getUTCDate(), month: d.getUTCMonth() + 1, year: d.getUTCFullYear(), weekday: d.getUTCDay() };
}

export function dayIndexOf(ms: number): number {
  return Math.floor((ms + OFFSET) / DAY);
}

export function dayStartMs(day: number): number {
  return day * DAY - OFFSET;
}

export const clockOf = (ms: number) => {
  const l = local(ms);
  return `${pad(Math.floor(l.minuteOfDay / 60))}:${pad(l.minuteOfDay % 60)}`;
};
export const dateOf = (ms: number) => {
  const l = local(ms);
  return `${pad(l.day)}/${pad(l.month)}`;
};
export const weekdayDateOf = (ms: number) => `${WEEKDAY[local(ms).weekday]} ${dateOf(ms)}`;

export function historyNow(scenarioMinuteOfDay: number, realNowMs: number): number {
  return dayStartMs(dayIndexOf(realNowMs)) + scenarioMinuteOfDay * MINUTE;
}

function dayLength(day: number): number {
  const d = new Date(day * DAY);
  const dayOfYear = Math.floor((day * DAY - Date.UTC(d.getUTCFullYear(), 0, 0)) / DAY);
  return 12 + 1.3 * Math.cos((2 * Math.PI * (dayOfYear - 355)) / 365);
}

function sun(ms: number): number {
  const half = dayLength(dayIndexOf(ms)) / 2;
  const sunrise = 12 - half;
  const h = local(ms).hours;
  if (h <= sunrise || h >= 12 + half) return 0;
  return Math.sin((Math.PI * (h - sunrise)) / (2 * half)) ** 1.3;
}

function hash(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function weather(day: number, today: number): number {
  if (day === today) return 1;
  return 1 - 0.6 * hash(day) ** 2;
}

function basePerformance(ms: number, cloud: number, seed = 0): number {
  const m = ms / MINUTE + seed * 997;
  const flicker = 1 - (1 - cloud) * 0.45 * (0.5 + 0.5 * Math.sin((2 * Math.PI * m) / 47 + cloud * 9));
  return (0.96 + 0.02 * Math.sin((2 * Math.PI * m) / 71) + 0.008 * Math.sin((2 * Math.PI * m) / 29 + 1)) * flicker;
}

export interface SolarModel {
  nowMs: number;
  at(ms: number): { watts: number; expectedW: number } | null;
}

export function solarModel(currentW: number, expectedNowW: number, nowMs: number, seed = 0): SolarModel {
  const today = dayIndexOf(nowMs);
  const sunNow = sun(nowMs);
  const peak = sunNow > 0.05 ? expectedNowW / sunNow : expectedNowW;
  const expectedAt = (ms: number) => peak * sun(ms) * weather(dayIndexOf(ms), today);
  const ratioNow = expectedNowW > 0 ? currentW / expectedNowW : 1;
  const kNow = ratioNow / basePerformance(nowMs, 1, seed);

  return {
    nowMs,
    at(ms) {
      if (ms > nowMs) return null;
      if (ms === nowMs) return { watts: currentW, expectedW: expectedNowW };
      const expectedW = expectedAt(ms);
      const cloud = weather(dayIndexOf(ms), today);
      const k = 1 + (kNow - 1) * Math.exp(-(nowMs - ms) / MINUTE / RECENT_MINUTES);
      return { watts: Math.max(0, Math.round(expectedW * basePerformance(ms, cloud, seed) * k)), expectedW: Math.round(expectedW) };
    },
  };
}

export function combineModels(models: readonly SolarModel[]): SolarModel {
  const nowMs = Math.min(...models.map((m) => m.nowMs));
  return {
    nowMs,
    at(ms) {
      if (ms > nowMs) return null;
      let watts = 0;
      let expectedW = 0;
      for (const m of models) {
        const p = m.at(ms);
        if (p) {
          watts += p.watts;
          expectedW += p.expectedW;
        }
      }
      return { watts, expectedW };
    },
  };
}

export function ratioSeries(history: History): (number | null)[] {
  if (history.kind === "daily") return history.points.map((p) => (p.expectedKWh > 0.05 ? Math.round((p.kWh / p.expectedKWh) * 100) : null));
  const peak = Math.max(...history.points.map((p) => p.expectedW), 1);
  return history.points.map((p) => (p.expectedW >= peak * 0.12 ? Math.round((p.watts / p.expectedW) * 100) : null));
}

export interface PowerPoint {
  atMs: number;
  label: string;
  tick?: string;
  watts: number;
  expectedW: number;
}

export interface DailyPoint {
  dayMs: number;
  label: string;
  tick: string;
  kWh: number;
  expectedKWh: number;
  partial: boolean;
}

export interface HistorySummary {
  kWh: number;
  expectedKWh: number;
  peak: { value: number; label: string } | null;
}

export type History =
  | { kind: "power"; startMs: number; endMs: number; points: PowerPoint[]; summary: HistorySummary }
  | { kind: "daily"; startMs: number; endMs: number; points: DailyPoint[]; summary: HistorySummary };

const round1 = (n: number) => Math.round(n * 10) / 10;

function energyBetween(model: SolarModel, fromMs: number, toMs: number) {
  const step = 15 * MINUTE;
  let kWh = 0;
  let expectedKWh = 0;
  for (let t = fromMs; t < toMs; t += step) {
    const p = model.at(t);
    if (!p) break;
    const hours = Math.min(step, toMs - t) / (60 * MINUTE);
    kWh += (p.watts * hours) / 1000;
    expectedKWh += (p.expectedW * hours) / 1000;
  }
  return { kWh, expectedKWh };
}

function resolutionOf(spanMinutes: number): { step: number; tick: number } | null {
  if (spanMinutes <= 8 * 60) return { step: 5, tick: 60 };
  if (spanMinutes <= 2 * 24 * 60) return { step: 15, tick: 3 * 60 };
  if (spanMinutes <= 14 * 24 * 60) return { step: 60, tick: 24 * 60 };
  return null;
}

export function historyFor(model: SolarModel, startMs: number, endMs: number): History {
  const end = Math.min(endMs, model.nowMs);
  const start = Math.min(startMs, end - 30 * MINUTE);
  const resolution = resolutionOf((end - start) / MINUTE);

  if (!resolution) {
    const points: DailyPoint[] = [];
    for (let day = dayIndexOf(start); day <= dayIndexOf(end - 1); day += 1) {
      const from = Math.max(dayStartMs(day), start);
      const to = Math.min(dayStartMs(day + 1), end);
      const { kWh, expectedKWh } = energyBetween(model, from, to);
      const noon = dayStartMs(day) + 12 * 60 * MINUTE;
      points.push({ dayMs: dayStartMs(day), label: weekdayDateOf(noon), tick: dateOf(noon), kWh: round1(kWh), expectedKWh: round1(expectedKWh), partial: to - from < DAY });
    }
    const best = points.reduce<DailyPoint | null>((b, p) => (!b || p.kWh > b.kWh ? p : b), null);
    return {
      kind: "daily",
      startMs: start,
      endMs: end,
      points,
      summary: {
        kWh: round1(points.reduce((s, p) => s + p.kWh, 0)),
        expectedKWh: round1(points.reduce((s, p) => s + p.expectedKWh, 0)),
        peak: best && best.kWh > 0 ? { value: best.kWh, label: best.label } : null,
      },
    };
  }

  const step = resolution.step * MINUTE;
  const times: number[] = [start];
  for (let t = Math.ceil((start + OFFSET) / step) * step - OFFSET; t < end; t += step) if (t > start) times.push(t);
  times.push(end);
  const crossesDays = dayIndexOf(start) !== dayIndexOf(end - 1);
  const daily = resolution.tick >= 24 * 60;
  const points: PowerPoint[] = times.map((t) => {
    const p = model.at(t)!;
    const l = local(t);
    const onTick = l.minuteOfDay % resolution.tick === 0 && t !== start && t !== end;
    const tick = onTick ? (daily ? weekdayDateOf(t) : clockOf(t)) : undefined;
    const label = daily ? `${weekdayDateOf(t)}, ${clockOf(t)}` : crossesDays ? `${dateOf(t)} ${clockOf(t)}` : clockOf(t);
    return { atMs: t, label, tick, watts: p.watts, expectedW: p.expectedW };
  });
  const { kWh, expectedKWh } = energyBetween(model, start, end);
  const peak = points.reduce<PowerPoint | null>((b, p) => (!b || p.watts > b.watts ? p : b), null);
  return {
    kind: "power",
    startMs: start,
    endMs: end,
    points,
    summary: { kWh: round1(kWh), expectedKWh: round1(expectedKWh), peak: peak && peak.watts > 0 ? { value: peak.watts, label: peak.label } : null },
  };
}

export function historyStart(nowMs: number): number {
  return dayStartMs(dayIndexOf(nowMs) - HISTORY_DAYS + 1);
}

export function tabOf(startMs: number, endMs: number): HistoryTab {
  const minutes = Math.round((endMs - startMs) / MINUTE);
  const match = (Object.keys(HISTORY_RANGES) as HistoryRange[]).find((r) => HISTORY_RANGES[r].minutes === minutes);
  return match ?? "custom";
}

export function windowOfDays(firstDay: number, lastDay: number, nowMs: number): { startMs: number; endMs: number } {
  const days = lastDay - firstDay + 1;
  const floor = historyStart(nowMs);
  if (lastDay >= dayIndexOf(nowMs)) return { startMs: Math.max(floor, nowMs - days * DAY), endMs: nowMs };
  return { startMs: Math.max(floor, dayStartMs(firstDay)), endMs: dayStartMs(lastDay + 1) };
}

export function shiftWindow(startMs: number, endMs: number, nowMs: number, direction: -1 | 1): { startMs: number; endMs: number } {
  const span = endMs - startMs;
  let nextEnd = endMs + direction * span;
  nextEnd = Math.min(nowMs, Math.max(historyStart(nowMs) + span, nextEnd));
  return { startMs: nextEnd - span, endMs: nextEnd };
}

export function formatKWh(kWh: number): string {
  return `${kWh.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: kWh < 100 ? 1 : 0 })} kWh`;
}

export function rangeLabel(startMs: number, endMs: number): string {
  const sameDay = dayIndexOf(startMs) === dayIndexOf(endMs - 1);
  const wholeDays = local(startMs).minuteOfDay === 0 && (local(endMs).minuteOfDay === 0 || endMs - startMs > 2 * DAY);
  if (sameDay && endMs - startMs === DAY) return dateOf(startMs);
  if (sameDay) return `${dateOf(startMs)}, ${clockOf(startMs)} – ${clockOf(endMs)}`;
  if (wholeDays || endMs - startMs > 2 * DAY) return `${dateOf(startMs)} – ${dateOf(endMs - 1)}`;
  return `${dateOf(startMs)} ${clockOf(startMs)} – ${dateOf(endMs)} ${clockOf(endMs)}`;
}
