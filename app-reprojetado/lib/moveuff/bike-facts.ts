import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { distanceMeters, formatDistance } from "./geo";
import { isDocked, loanFor, type Loan } from "./loan";
import { LOW_BATTERY } from "./occurrence";

export interface BikeFacts {
  batteryPercent: number;
  batteryLow: boolean;
  nearest: { name: string; distance: string } | null;
  positionIsStale: boolean;
  lastReadingTime: string;
  others: { normal: number; total: number } | null;
  loan: Loan | null;
  charging: boolean | null;
  faultCode: { code: string; description: string } | null;
  communication: StudyBikeSnapshot["communication"];
}

function chargingOf(bike: StudyBikeSnapshot, stations: readonly StudyStation[]): boolean | null {
  if (!isDocked(bike, stations)) return null;
  const dock = stations.flatMap((s) => s.docks).find((d) => d.occupied && d.bikeId === bike.id);
  return dock?.charging ?? null;
}

export function bikeFactsOf(
  bike: StudyBikeSnapshot,
  bikes: readonly StudyBikeSnapshot[],
  stations: readonly StudyStation[],
): BikeFacts {
  const nearest = stations
    .map((station) => ({ station, meters: distanceMeters(bike.geoPosition, station.geoPosition) }))
    .sort((a, b) => a.meters - b.meters)[0];
  const others = bikes.filter((other) => other.id !== bike.id);
  return {
    batteryPercent: bike.batteryPercent,
    batteryLow: bike.batteryPercent < LOW_BATTERY,
    nearest: nearest
      ? { name: nearest.station.name.replace("Estação de ", ""), distance: formatDistance(nearest.meters) }
      : null,
    positionIsStale: bike.communication !== "normal",
    lastReadingTime: bike.lastReadingScenarioTime,
    others: others.length > 0 ? { normal: others.filter((o) => o.communication === "normal").length, total: others.length } : null,
    loan: loanFor(bike, stations),
    charging: chargingOf(bike, stations),
    faultCode: bike.faultCode ?? null,
    communication: bike.communication,
  };
}
