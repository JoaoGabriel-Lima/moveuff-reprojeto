import type { StudyStation } from "@/lib/study/domain";

export type GenerationStatus = "ok" | "low" | "none";

export const GENERATION_LABEL: Record<GenerationStatus, string> = {
  ok: "Gerando normalmente",
  low: "Abaixo do esperado",
  none: "Sem geração",
};

export const GENERATION_OK_RATIO = 0.8;
export const GENERATION_NONE_RATIO = 0.1;

export interface StationPower {
  station: StudyStation;
  watts: number;
  expectedW: number;
  ratio: number;
  status: GenerationStatus;
}

export function statusOfRatio(ratio: number): GenerationStatus {
  if (ratio >= GENERATION_OK_RATIO) return "ok";
  if (ratio < GENERATION_NONE_RATIO) return "none";
  return "low";
}

export function stationPower(station: StudyStation): StationPower | null {
  if (!station.energy) return null;
  const { generationW, expectedW } = station.energy;
  const ratio = expectedW > 0 ? generationW / expectedW : 0;
  return { station, watts: generationW, expectedW, ratio, status: statusOfRatio(ratio) };
}

export interface FleetGeneration {
  totalW: number;
  expectedW: number;
  stations: StationPower[];
  status: GenerationStatus;
  problems: StationPower[];
}

const SEVERITY: Record<GenerationStatus, number> = { ok: 0, low: 1, none: 2 };

export function fleetGeneration(stations: readonly StudyStation[]): FleetGeneration {
  const list = stations.map(stationPower).filter((x): x is StationPower => x !== null);
  const status = list.reduce<GenerationStatus>((worst, s) => (SEVERITY[s.status] > SEVERITY[worst] ? s.status : worst), "ok");
  return {
    totalW: list.reduce((sum, s) => sum + s.watts, 0),
    expectedW: list.reduce((sum, s) => sum + s.expectedW, 0),
    stations: list,
    status,
    problems: list.filter((s) => s.status !== "ok"),
  };
}

export function formatWatts(watts: number): string {
  return watts >= 1000 ? `${(watts / 1000).toFixed(2).replace(".", ",")} kW` : `${watts.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} W`;
}
