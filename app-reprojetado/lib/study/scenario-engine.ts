import type {
  BikeId,
  StudyBike,
  StudyBikeSnapshot,
  StudyGeoPosition,
  StudyPosition,
  StudyRuntime,
  StudyScenario,
  StudySnapshot,
} from "./domain";
import { evaluateUrgency } from "@/lib/moveuff/urgency";
import { ROUND_ONE_SCENARIO } from "./scenarios/round-one-v1";

export const ROUTE_SEGMENT_DURATION_MS = 8_000;

export function geoPositionAt(
  route: readonly StudyGeoPosition[],
  elapsedScenarioMs: number,
  segmentDurationMs = ROUTE_SEGMENT_DURATION_MS,
): StudyGeoPosition {
  if (route.length === 0) return { lat: 0, lng: 0 };
  if (route.length === 1 || segmentDurationMs <= 0) return { ...route[0] };

  const safeElapsed = Number.isFinite(elapsedScenarioMs)
    ? Math.max(0, elapsedScenarioMs)
    : 0;
  const totalDuration = (route.length - 1) * segmentDurationMs;
  const cycleElapsed = safeElapsed % totalDuration;
  const segmentIndex = Math.min(
    route.length - 2,
    Math.floor(cycleElapsed / segmentDurationMs),
  );
  const segmentElapsed = cycleElapsed - segmentIndex * segmentDurationMs;
  const progress = segmentElapsed / segmentDurationMs;
  const start = route[segmentIndex];
  const end = route[segmentIndex + 1];

  return {
    lat: start.lat + (end.lat - start.lat) * progress,
    lng: start.lng + (end.lng - start.lng) * progress,
  };
}

export function traveledRoute<T extends StudyGeoPosition | StudyPosition>(
  route: readonly T[],
  elapsedScenarioMs: number,
  current: T,
  segmentDurationMs = ROUTE_SEGMENT_DURATION_MS,
): T[] {
  if (route.length < 2 || segmentDurationMs <= 0) return [{ ...current }];
  const safeElapsed = Number.isFinite(elapsedScenarioMs) ? Math.max(0, elapsedScenarioMs) : 0;
  const cycleElapsed = safeElapsed % ((route.length - 1) * segmentDurationMs);
  const segmentIndex = Math.min(route.length - 2, Math.floor(cycleElapsed / segmentDurationMs));
  return [...route.slice(0, segmentIndex + 1).map((point) => ({ ...point })), { ...current }];
}

export function positionAt(
  route: readonly StudyPosition[],
  elapsedScenarioMs: number,
  segmentDurationMs = ROUTE_SEGMENT_DURATION_MS,
): StudyPosition {
  if (route.length === 0) return { x: 0, y: 0 };
  if (route.length === 1 || segmentDurationMs <= 0) return { ...route[0] };

  const safeElapsed = Number.isFinite(elapsedScenarioMs)
    ? Math.max(0, elapsedScenarioMs)
    : 0;
  const totalDuration = (route.length - 1) * segmentDurationMs;
  const cycleElapsed = safeElapsed % totalDuration;
  const segmentIndex = Math.min(
    route.length - 2,
    Math.floor(cycleElapsed / segmentDurationMs),
  );
  const segmentElapsed = cycleElapsed - segmentIndex * segmentDurationMs;
  const progress = segmentElapsed / segmentDurationMs;
  const start = route[segmentIndex];
  const end = route[segmentIndex + 1];

  return {
    x: start.x + (end.x - start.x) * progress,
    y: start.y + (end.y - start.y) * progress,
  };
}

function addMilliseconds(iso: string, milliseconds: number) {
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return iso;
  return new Date(timestamp + Math.max(0, milliseconds)).toISOString();
}

function snapshotBike(
  bike: StudyBike,
  elapsedScenarioMs: number,
  virtualStartIso: string,
  stations: StudyScenario["stations"],
): StudyBikeSnapshot {
  const position = bike.route?.length
    ? positionAt(bike.route, elapsedScenarioMs)
    : { ...bike.initialPosition };
  const geoPosition = bike.geoRoute?.length
    ? geoPositionAt(bike.geoRoute, elapsedScenarioMs)
    : { ...bike.geoInitialPosition };
  const routeHistory = bike.route?.length
    ? traveledRoute(bike.route, elapsedScenarioMs, position)
    : [{ ...bike.initialPosition }];
  const geoRouteHistory = bike.geoRoute?.length
    ? traveledRoute(bike.geoRoute, elapsedScenarioMs, geoPosition)
    : [{ ...bike.geoInitialPosition }];

  const scenarioTime = addMilliseconds(virtualStartIso, elapsedScenarioMs);
  const urgency = evaluateUrgency(bike, {
    nowIso: scenarioTime,
    docked: stations.some((station) => station.docks.some((dock) => dock.bikeId === bike.id && dock.occupied)),
    moving: Boolean(bike.route && bike.route.length > 1),
  });

  return {
    ...bike,
    urgency,
    position,
    geoPosition,
    routeHistory,
    geoRouteHistory,
    scenarioTime,
    elapsedScenarioMs,
  };
}

export function stationsForDisplay(scenario: StudyScenario): StudyScenario["stations"] {
  const moving = new Set(scenario.bikes.filter((b) => b.route && b.route.length > 1).map((b) => b.id));
  return scenario.stations.map((station) => {
    const freed = station.docks.filter((d) => d.occupied && d.bikeId && moving.has(d.bikeId)).length;
    if (freed === 0) return station;
    return {
      ...station,
      available: station.available + freed,
      docks: station.docks.map((d) =>
        d.occupied && d.bikeId && moving.has(d.bikeId)
          ? { ...d, occupied: false, bikeId: null, batteryPercent: null, charging: false }
          : d,
      ),
    };
  });
}

export function createScenarioRuntime(
  scenario: StudyScenario = ROUND_ONE_SCENARIO,
): StudyRuntime {
  const scenarioByBike = new Map(scenario.bikes.map((bike) => [bike.id, bike]));
  const displayStations = stationsForDisplay(scenario);

  return {
    getScenario: () => scenario,
    getSnapshot: (elapsedScenarioMs) => ({
      scenarioVersion: scenario.version,
      scenarioTime: addMilliseconds(scenario.virtualStartIso, elapsedScenarioMs),
      elapsedScenarioMs: Math.max(0, elapsedScenarioMs),
      bikes: scenario.bikes.map((bike) => snapshotBike(bike, elapsedScenarioMs, scenario.virtualStartIso, scenario.stations)),
      stations: displayStations,
    }),
    getBike: (id: BikeId, elapsedScenarioMs) => {
      const bike = scenarioByBike.get(id);
      return bike ? snapshotBike(bike, elapsedScenarioMs, scenario.virtualStartIso, scenario.stations) : null;
    },
    getBikeEvents: (id: BikeId) =>
      scenario.events.filter((event) => event.bikeId === id),
  };
}
