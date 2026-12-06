export const SCENARIO_VERSIONS = ["round-one-v1", "fleet-demo"] as const;
export type ScenarioVersion = (typeof SCENARIO_VERSIONS)[number];

export type BikeId = string;

export type ScenarioId = ScenarioVersion;

export const STUDY_TASK_IDS = ["T1", "T2", "T3"] as const;
export type StudyTaskId = (typeof STUDY_TASK_IDS)[number];

export const TASKS_BY_SCENARIO: Record<ScenarioVersion, readonly StudyTaskId[]> = {
  "round-one-v1": ["T1", "T2"],
  "fleet-demo": ["T3"],
};

export type SessionStatus = "running" | "paused" | "closing" | "ended";

export type TaskRunStatus =
  | "running"
  | "paused"
  | "completed"
  | "cancelled";

export interface StudyPosition {
  readonly x: number;
  readonly y: number;
}

export interface StudyGeoPosition {
  readonly lat: number;
  readonly lng: number;
}

export interface StudyDock {
  readonly dockNumber: number;
  readonly occupied: boolean;
  readonly batteryPercent: number | null;
  readonly bikeId: BikeId | null;
  readonly charging?: boolean;
}

export interface StationEnergy {
  readonly generationW: number;
  readonly expectedW: number;
}

export interface StationHydrogen {
  readonly tankPercent: number;
  readonly pressureBar: number;
  readonly refillsLeft: number;
  readonly status: "ready" | "low" | "refilling";
}

export interface StudyStation {
  readonly energy?: StationEnergy;
  readonly hydrogen?: StationHydrogen;
  readonly id: string;
  readonly name: string;
  readonly address: string;
  readonly capacity: number;
  readonly available: number;
  readonly position: StudyPosition;
  readonly geoPosition: StudyGeoPosition;
  readonly docks: readonly StudyDock[];
}

export interface BikeFacts {
  readonly speedKmh?: number;
  readonly temperatureC?: number;
  readonly outsideArea?: boolean;
  readonly loanMinutes?: number;
  readonly idleMinutes?: number;
  readonly batteryRemoved?: boolean;
  readonly hydrogenPressureDrop?: boolean;
  readonly noCommSince?: string;
  readonly returnedAfterSeconds?: number;
  readonly userReport?: string;
}

export interface StudyBike {
  readonly id: BikeId;
  readonly label: string;
  readonly status: "normal" | "attention" | "offline";
  readonly batteryPercent: number;
  readonly communication: "normal" | "degraded" | "lost";
  readonly lastReadingScenarioTime: string;
  readonly expectedAreaId: string;
  readonly initialPosition: StudyPosition;
  readonly geoInitialPosition: StudyGeoPosition;
  readonly route?: readonly StudyPosition[];
  readonly geoRoute?: readonly StudyGeoPosition[];
  readonly facts?: BikeFacts;
  readonly faultCode?: Readonly<{ code: string; description: string }>;
  readonly batteryVoltage?: number;
  readonly batteryCurrent?: number;
  readonly hydrogenPressure?: number;
  readonly hydrogenVoltage?: number;
  readonly hydrogenCurrent?: number;
  readonly satelliteAvailable?: boolean;
  readonly navigationFailed?: boolean;
  readonly actuators?: Readonly<{
    lantern: boolean;
    motor: boolean;
    alarm: boolean;
    hydrogenCell: boolean;
    hydrogenTank: boolean;
    batteryLock: boolean;
  }>;
}

export interface OperationalEvent {
  readonly id: string;
  readonly bikeId: BikeId;
  readonly scenarioTime: string;
  readonly kind: "movement" | "communication" | "battery" | "system";
  readonly severity: "info" | "warning" | "critical";
  readonly title: string;
  readonly description: string;
}

export interface StudyScenario {
  readonly version: ScenarioId;
  readonly virtualStartIso: string;
  readonly map: Readonly<{
    width: number;
    height: number;
    expectedAreaId: string;
    expectedAreaLabel: string;
    expectedAreaPolygon: readonly StudyGeoPosition[];
    googleCenter: StudyGeoPosition;
    googleZoom: number;
  }>;
  readonly bikes: readonly StudyBike[];
  readonly stations: readonly StudyStation[];
  readonly events: readonly OperationalEvent[];
}

export interface UrgencyHit {
  readonly rule: string;
  readonly level: "crit" | "warn" | "info";
}

export interface StudyBikeSnapshot extends StudyBike {
  readonly urgency: UrgencyHit | null;
  readonly position: StudyPosition;
  readonly geoPosition: StudyGeoPosition;
  readonly scenarioTime: string;
  readonly elapsedScenarioMs: number;
  readonly routeHistory: readonly StudyPosition[];
  readonly geoRouteHistory: readonly StudyGeoPosition[];
}

export interface StudySnapshot {
  readonly scenarioVersion: ScenarioId;
  readonly scenarioTime: string;
  readonly elapsedScenarioMs: number;
  readonly bikes: readonly StudyBikeSnapshot[];
  readonly stations: readonly StudyStation[];
}

export interface StudyRuntime {
  getScenario(): StudyScenario;
  getSnapshot(elapsedScenarioMs: number): StudySnapshot;
  getBike(id: BikeId, elapsedScenarioMs: number): StudyBikeSnapshot | null;
  getBikeEvents(id: BikeId): readonly OperationalEvent[];
}
