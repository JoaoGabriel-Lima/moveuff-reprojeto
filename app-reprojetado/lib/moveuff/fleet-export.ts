import { CAUSE_LABEL, LEVEL_LABEL, causeOf, levelOf } from "./fleet-state";
import { readingAgeMs } from "./format";
import type { StudyBikeSnapshot } from "@/lib/study/domain";

const COMMUNICATION = { normal: "Normal", degraded: "Degradada", lost: "Sem comunicação" } as const;

function cell(value: string | number): string {
  const text = String(value);
  return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function fleetCsv(bikes: readonly StudyBikeSnapshot[], scenarioIso: string): string {
  const header = ["Placa", "Estado", "Motivo", "Bateria (%)", "Comunicação", "Última leitura", "Idade da leitura (min)", "Latitude", "Longitude"];
  const lines = bikes.map((b) => {
    const age = readingAgeMs(b.lastReadingScenarioTime, scenarioIso);
    return [
      b.label,
      LEVEL_LABEL[levelOf(b)],
      CAUSE_LABEL[causeOf(b)],
      b.batteryPercent,
      COMMUNICATION[b.communication],
      b.lastReadingScenarioTime,
      age === null ? "" : Math.round(age / 60_000),
      b.geoPosition.lat.toFixed(6).replace(".", ","),
      b.geoPosition.lng.toFixed(6).replace(".", ","),
    ]
      .map(cell)
      .join(";");
  });
  return [header.join(";"), ...lines].join("\r\n");
}

export interface EnergySummary {
  average: number;
  lowest: StudyBikeSnapshot | null;
  below20: number;
}

export function energySummary(bikes: readonly StudyBikeSnapshot[]): EnergySummary {
  if (bikes.length === 0) return { average: 0, lowest: null, below20: 0 };
  const sum = bikes.reduce((acc, b) => acc + b.batteryPercent, 0);
  const lowest = [...bikes].sort((a, b) => a.batteryPercent - b.batteryPercent)[0];
  return { average: Math.round(sum / bikes.length), lowest, below20: bikes.filter((b) => b.batteryPercent < 20).length };
}
