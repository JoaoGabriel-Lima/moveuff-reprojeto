"use client";

import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { useTelemetry } from "@/providers/telemetry-provider";
import { PiSolarPanel } from "react-icons/pi";
import { EnergyProductionGraph } from "./Graphs/energyProduction";

export default function StationFlow({
  station,
  selectedCenter,
  setSelectedCenter,
  showEnergy = false,
  styled = false,
}: Readonly<{
  station: StudyStation;
  selectedCenter: StudyBikeSnapshot | StudyStation | null;
  setSelectedCenter?: (item: StudyBikeSnapshot | StudyStation | null) => void;
  showEnergy?: boolean;
  styled?: boolean;
}>) {
  const { track } = useTelemetry();
  const selected = Boolean(
    selectedCenter && "docks" in selectedCenter && selectedCenter.id === station.id,
  );
  const className = `w-full rounded-2xl p-5 text-left transition-[background-color,transform] ${
    selected
      ? "bg-neutral-200 dark:bg-neutral-700"
      : styled
        ? "bg-neutral-100 outline outline-1 outline-[#444351] dark:bg-[#363540]"
        : "bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700"
  }`;
  const content = (
    <>
      <div className="flex w-full items-center gap-4">
        <PiSolarPanel className="text-3xl text-black dark:text-white" />
        <div className="flex min-w-0 flex-1 flex-col text-[#213a5f] dark:text-[#e9f2ff]">
          <span className="font-semibold">{station.name}</span>
          <span className="text-xs text-slate-400 dark:text-slate-300">{station.address}</span>
          {!showEnergy ? <span className="mt-1 text-xs text-green-600 dark:text-green-400">{station.available} vagas disponíveis</span> : null}
        </div>
      </div>
      {showEnergy ? (
        <div className="mt-4 flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-2 text-xs">
            {[
              ["Energia total", "--- kWh"],
              ["Energia solar", "--- kWh"],
              ["Energia elétrica", "--- kWh"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-[#434252] p-3">
                <div className="text-slate-400">{label}</div>
                <div className="mt-1 font-semibold text-white">{value}</div>
              </div>
            ))}
          </div>
          <EnergyProductionGraph />
        </div>
      ) : null}
    </>
  );

  if (showEnergy) {
    return <div data-study-id={`station-card-${station.id}`} className={className}>{content}</div>;
  }

  return (
    <button
      type="button"
      data-study-id={`station-card-${station.id}`}
      onClick={() => {
        track("semantic_click", `map-marker-${station.id}`, { kind: "station" });
        setSelectedCenter?.(station);
      }}
      className={`${className} active:scale-[0.985]`}
    >
      {content}
    </button>
  );
}
