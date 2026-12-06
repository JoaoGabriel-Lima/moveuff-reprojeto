import type { ScenarioId, StudyRuntime } from "./domain";
import { createScenarioRuntime } from "./scenario-engine";
import { FLEET_DEMO_SCENARIO } from "./scenarios/fleet-demo";

export type { StudyRuntime } from "./domain";

export const studyRuntime: StudyRuntime = createScenarioRuntime();

const demoRuntime: StudyRuntime = createScenarioRuntime(FLEET_DEMO_SCENARIO);

export const SCENARIO_LABEL: Record<ScenarioId, string> = {
  "round-one-v1": "Avaliação (3 bicicletas)",
  "fleet-demo": "Demonstração (15 bicicletas)",
};

export function chooseScenario(
  requested: ScenarioId | null | undefined,
  study: { hasSession: boolean; sessionScenario: ScenarioId | null },
): ScenarioId {
  if (study.hasSession) return study.sessionScenario ?? "round-one-v1";
  return requested === "round-one-v1" ? "round-one-v1" : "fleet-demo";
}

export function runtimeFor(id: ScenarioId): StudyRuntime {
  return id === "fleet-demo" ? demoRuntime : studyRuntime;
}

export function getScenarioElapsedMs(startedAtMonotonicMs: number, now = performance.now()) {
  return Math.max(0, now - startedAtMonotonicMs);
}
