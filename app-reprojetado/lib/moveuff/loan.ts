import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { ROUTE_SEGMENT_DURATION_MS } from "@/lib/study/scenario-engine";

export interface Loan {
  userCode: string;
  sinceMinutes: number;
  priorUses: number;
}

export interface PastLoan {
  id: string;
  userCode: string;
  daysAgo: number;
  endMinuteOfDay: number;
  durationMin: number;
  fromStation: string;
  toStation: string;
  fromStationId: string;
  toStationId: string;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

const userCodeOf = (h: number) => `U-${(h & 0xffff).toString(16).toUpperCase().padStart(4, "0")}`;

export function isDocked(
  bike: Pick<StudyBikeSnapshot, "id" | "route">,
  stations: readonly Pick<StudyStation, "docks">[],
): boolean {
  if (bike.route && bike.route.length > 1) return false;
  return stations.some((station) => station.docks.some((dock) => dock.bikeId === bike.id && dock.occupied));
}

export function loanFor(
  bike: Pick<StudyBikeSnapshot, "id" | "route"> & Partial<Pick<StudyBikeSnapshot, "facts" | "elapsedScenarioMs" | "geoRoute">>,
  stations: readonly Pick<StudyStation, "docks">[],
): Loan | null {
  if (isDocked(bike, stations)) return null;
  const h = hash(bike.id);
  return {
    userCode: userCodeOf(h),
    sinceMinutes: loanMinutesOf(bike, h),
    priorUses: (h >>> 16) % 38,
  };
}

function loanMinutesOf(bike: Partial<Pick<StudyBikeSnapshot, "facts" | "elapsedScenarioMs" | "geoRoute" | "route">>, h: number): number {
  if (bike.facts?.loanMinutes !== undefined) return bike.facts.loanMinutes;
  const segments = (bike.geoRoute?.length ?? bike.route?.length ?? 0) - 1;
  if (segments > 0 && bike.elapsedScenarioMs !== undefined) {
    const cycle = bike.elapsedScenarioMs % (segments * ROUTE_SEGMENT_DURATION_MS);
    return Math.max(1, Math.ceil(cycle / 60_000));
  }
  return 6 + ((h >>> 8) % 40);
}

export const LOAN_HISTORY_DAYS = 90;
const REGULARS = 14;

export function loanHistoryFor(
  bike: Pick<StudyBikeSnapshot, "id">,
  stations: readonly Pick<StudyStation, "id" | "name">[],
): PastLoan[] {
  if (stations.length === 0) return [];
  const loans: PastLoan[] = [];
  const dayStart = 6 * 60;
  const dayEnd = 23 * 60 + 30;
  for (let daysAgo = 1; daysAgo <= LOAN_HISTORY_DAYS; daysAgo += 1) {
    const count = hash(`${bike.id}@${daysAgo}`) % 4;
    const slot = (dayEnd - dayStart) / Math.max(1, count);
    for (let j = 0; j < count; j += 1) {
      const h = hash(`${bike.id}@${daysAgo}#${j}`);
      const from = h % stations.length;
      const to = (from + ((h >>> 5) % 2)) % stations.length;
      const durationMin = 8 + ((h >>> 13) % 48);
      const latestEnd = dayStart + slot * (j + 1);
      const earliestEnd = dayStart + slot * j + durationMin;
      const endMinuteOfDay = Math.round(earliestEnd + ((h >>> 9) % 1000) / 1000 * Math.max(0, latestEnd - earliestEnd));
      const regular = (h >>> 20) % 10 < 4;
      loans.push({
        id: `${bike.id}-${daysAgo}-${j}`,
        userCode: regular ? userCodeOf(hash(`frequente-${(h >>> 24) % REGULARS}`)) : userCodeOf(h >>> 3),
        daysAgo,
        endMinuteOfDay,
        durationMin,
        fromStation: stations[from].name,
        toStation: stations[to].name,
        fromStationId: stations[from].id,
        toStationId: stations[to].id,
      });
    }
  }
  return loans.sort((a, b) => a.daysAgo - b.daysAgo || b.endMinuteOfDay - a.endMinuteOfDay);
}

export function userCodeForBike(bikeId: string): string {
  return userCodeOf(hash(bikeId));
}
