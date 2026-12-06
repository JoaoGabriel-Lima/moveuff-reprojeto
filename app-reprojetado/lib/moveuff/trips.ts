import type { StudyBikeSnapshot, StudyGeoPosition, StudyStation } from "@/lib/study/domain";
import { minuteOfDayClock, scenarioDayAgoLabel, scenarioMinutesOfDay } from "./format";
import { distanceMeters } from "./geo";
import { ROUTE_SEGMENT_DURATION_MS } from "@/lib/study/scenario-engine";
import { loanFor, loanHistoryFor, type PastLoan } from "./loan";

export interface TripPoint {
  position: StudyGeoPosition;
  clock: string;
  offsetSeconds: number;
  speedKmh: number;
  batteryPercent: number;
  distanceM: number;
}

export type TripSummary = Omit<Trip, "points" | "distanceM">;

export interface Trip {
  id: string;
  live: boolean;
  userCode: string;
  day: string;
  startClock: string;
  endClock: string | null;
  durationMin: number;
  fromStation: string | null;
  toStation: string | null;
  distanceM: number;
  points: TripPoint[];
}

export const LIVE_TRIP_ID = "atual";
const short = (name: string) => name.replace("Estação de ", "");

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function dedupe(path: readonly StudyGeoPosition[]): StudyGeoPosition[] {
  return path.filter((p, i) => i === 0 || distanceMeters(path[i - 1], p) > 0.5);
}

const RIDING_SPEED = 14 / 3.6;

function timedPoints(path: readonly StudyGeoPosition[], startMinuteOfDay: number, durationSec: number, batteryStart: number, batteryEnd: number, seed: number): TripPoint[] {
  const segments = path.slice(1).map((p, i) => distanceMeters(path[i], p));
  const totalDistance = segments.reduce((s, d) => s + d, 0);
  let stopAt = -1;
  for (let i = 1; i < path.length - 1; i += 1) if (stopAt < 0 || distanceMeters(path[0], path[i]) > distanceMeters(path[0], path[stopAt])) stopAt = i;
  const ridingSec = Math.min(durationSec, totalDistance / RIDING_SPEED);
  const stopSec = stopAt > 0 && durationSec - ridingSec >= 60 ? durationSec - ridingSec : 0;
  const movingSec = durationSec - stopSec;
  const weights = segments.map((d, i) => d * (1 + 0.35 * Math.sin(i * 1.7 + seed)));
  const totalWeight = weights.reduce((s, w) => s + w, 0) || 1;
  const segSeconds = weights.map((w) => (w / totalWeight) * movingSec);

  const points: TripPoint[] = [];
  let t = 0;
  let distance = 0;
  const push = (position: StudyGeoPosition, speedMs: number) => {
    const share = totalDistance > 0 ? distance / totalDistance : 0;
    points.push({
      position,
      clock: minuteOfDayClock(Math.floor((((startMinuteOfDay + t / 60) % 1440) + 1440) % 1440)),
      offsetSeconds: Math.round(t),
      speedKmh: Math.round(Math.min(32, speedMs * 3.6) * 10) / 10,
      batteryPercent: Math.round((batteryStart + (batteryEnd - batteryStart) * share) * 10) / 10,
      distanceM: Math.round(distance),
    });
  };
  path.forEach((position, i) => {
    if (i > 0) {
      t += segSeconds[i - 1];
      distance += segments[i - 1];
    }
    const speed = i === 0 ? 0 : segments[i - 1] / Math.max(0.05, segSeconds[i - 1]);
    push(position, speed);
    if (i === stopAt && stopSec > 0) {
      t += stopSec;
      push(position, 0);
    }
  });
  return points;
}

function nearestIndex(route: readonly StudyGeoPosition[], p: StudyGeoPosition): number {
  let best = 0;
  let bestD = Infinity;
  route.forEach((q, i) => {
    const d = distanceMeters(p, q);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

export function pastPath(streets: readonly StudyGeoPosition[], from: StudyGeoPosition, to: StudyGeoPosition, seed: number): StudyGeoPosition[] {
  if (streets.length < 2) return dedupe([from, to]);
  const i = nearestIndex(streets, from);
  const j = nearestIndex(streets, to);
  if (Math.abs(i - j) >= 3) {
    const along = i < j ? streets.slice(i, j + 1) : streets.slice(j, i + 1).reverse();
    return dedupe([from, ...along, to]);
  }
  const length = 10 + (seed % 18);
  const forward = i + length < streets.length;
  const end = forward ? i + length : Math.max(0, i - length);
  const out = forward ? streets.slice(i, end + 1) : streets.slice(end, i + 1).reverse();
  return dedupe([from, ...out, ...out.slice(0, -1).reverse(), to]);
}

export function knownStreets(bikes: readonly Pick<StudyBikeSnapshot, "geoRoute">[]): StudyGeoPosition[] {
  return bikes.reduce<readonly StudyGeoPosition[]>((best, b) => ((b.geoRoute?.length ?? 0) > best.length ? b.geoRoute! : best), []).slice();
}

function nearestStation(stations: readonly StudyStation[], p: StudyGeoPosition, withinM = 120): StudyStation | null {
  const found = stations.map((s) => ({ s, d: distanceMeters(s.geoPosition, p) })).sort((a, b) => a.d - b.d)[0];
  return found && found.d <= withinM ? found.s : null;
}

function observedPoints(path: readonly StudyGeoPosition[], segmentSeconds: number, nowOffset: number, nowMinuteOfDay: number, batteryNow: number): TripPoint[] {
  const offsets = path.map((_, i) => (i === path.length - 1 ? nowOffset : i * segmentSeconds));
  const segments = path.slice(1).map((p, i) => distanceMeters(path[i], p));
  const raw = segments.map((d, i) => (d / Math.max(1, offsets[i + 1] - offsets[i])) * 3.6);
  const speeds = path.map((_, i) => {
    const window = raw.slice(Math.max(0, i - 3), i + 1);
    return window.length ? window.reduce((s, v) => s + v, 0) / window.length : 0;
  });
  let distance = 0;
  return path.map((position, i) => {
    if (i > 0) distance += segments[i - 1];
    const secondsAgo = nowOffset - offsets[i];
    return {
      position,
      clock: minuteOfDayClock(Math.floor((((nowMinuteOfDay - secondsAgo / 60) % 1440) + 1440) % 1440)),
      offsetSeconds: Math.round(offsets[i]),
      speedKmh: Math.round(Math.min(32, speeds[i]) * 10) / 10,
      batteryPercent: Math.round(Math.min(100, batteryNow + (secondsAgo / 60) * 0.3) * 10) / 10,
      distanceM: Math.round(distance),
    };
  });
}

export function liveTripOf(bike: StudyBikeSnapshot, stations: readonly StudyStation[], scenarioIso: string): Trip | null {
  const loan = loanFor(bike, stations);
  if (!loan || !bike.geoRoute || bike.geoRoute.length < 2) return null;
  const path = bike.geoRouteHistory;
  if (path.length < 2) return null;
  const segmentSeconds = ROUTE_SEGMENT_DURATION_MS / 1000;
  const cycleSeconds = (bike.elapsedScenarioMs % ((bike.geoRoute.length - 1) * ROUTE_SEGMENT_DURATION_MS)) / 1000;
  const now = scenarioMinutesOfDay(scenarioIso) ?? 0;
  const points = observedPoints(path, segmentSeconds, Math.max(cycleSeconds, (path.length - 2) * segmentSeconds), now, bike.batteryPercent);
  const start = now - loan.sinceMinutes;
  const from = nearestStation(stations, path[0]);
  return {
    id: LIVE_TRIP_ID,
    live: true,
    userCode: loan.userCode,
    day: "Hoje",
    startClock: minuteOfDayClock(((start % 1440) + 1440) % 1440),
    endClock: null,
    durationMin: loan.sinceMinutes,
    fromStation: from ? short(from.name) : null,
    toStation: null,
    distanceM: points[points.length - 1].distanceM,
    points,
  };
}

export function tripSummaryOf(loan: PastLoan, scenarioIso: string): TripSummary {
  const start = loan.endMinuteOfDay - loan.durationMin;
  return {
    id: loan.id,
    live: false,
    userCode: loan.userCode,
    day: scenarioDayAgoLabel(scenarioIso, loan.daysAgo),
    startClock: minuteOfDayClock(((start % 1440) + 1440) % 1440),
    endClock: minuteOfDayClock(loan.endMinuteOfDay),
    durationMin: loan.durationMin,
    fromStation: short(loan.fromStation),
    toStation: short(loan.toStation),
  };
}

export function pastTripOf(loan: PastLoan, stations: readonly StudyStation[], streets: readonly StudyGeoPosition[], scenarioIso: string): Trip | null {
  const from = stations.find((s) => s.id === loan.fromStationId);
  const to = stations.find((s) => s.id === loan.toStationId);
  if (!from || !to) return null;
  const seed = hash(loan.id);
  const path = pastPath(streets, from.geoPosition, to.geoPosition, seed);
  const start = loan.endMinuteOfDay - loan.durationMin;
  const batteryStart = 70 + (seed % 28);
  const points = timedPoints(path, start, loan.durationMin * 60, batteryStart, batteryStart - loan.durationMin * 0.3, seed % 7);
  return { ...tripSummaryOf(loan, scenarioIso), distanceM: points[points.length - 1].distanceM, points };
}

export function tripsOf(bike: StudyBikeSnapshot, bikes: readonly StudyBikeSnapshot[], stations: readonly StudyStation[], scenarioIso: string): Trip[] {
  const streets = knownStreets(bikes);
  const live = liveTripOf(bike, stations, scenarioIso);
  const past = loanHistoryFor(bike, stations)
    .map((loan) => pastTripOf(loan, stations, streets, scenarioIso))
    .filter((t): t is Trip => t !== null);
  return live ? [live, ...past] : past;
}
