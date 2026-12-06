"use client";

import type { StudyStation } from "@/lib/study/domain";
import { PiLightningFill, PiSolarPanel } from "react-icons/pi";

export default function DockStationFlow({
  station,
}: Readonly<{
  station: StudyStation;
}>) {
  return (
    <div className="flex w-full flex-col justify-between gap-3 rounded-2xl bg-[#363540] px-4 py-3 outline outline-1 outline-[#444351] min-[1641px]:flex-row">
      <div
        key={station.id}
        className="p-1 rounded-2xl flex gap-4  cursor-pointer items-center"
      >
        <PiSolarPanel className="text-3xl  text-white" />
        <div className="flex flex-col  text-white">
          <span className="font-semibold">{station.name}</span>
          <span className="text-xs text-slate-300">{station.address} · {station.available}/{station.capacity} livres</span>
        </div>
      </div>
      <div className="flex flex-wrap justify-evenly gap-2 rounded-xl bg-[#434252] p-3">
        {station.docks.map((dock) => (
          <div key={dock.dockNumber} className="flex flex-col items-center gap-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#7c54af] bg-[#624b7d] text-sm font-semibold text-white">
              {dock.dockNumber.toString().padStart(2, "0")}
            </div>
            <span className={`flex items-center gap-0.5 rounded-sm px-1 py-0.5 text-[10px] font-semibold text-white ${!dock.occupied || dock.batteryPercent === null ? "bg-neutral-600" : dock.batteryPercent > 80 ? "bg-green-600" : dock.batteryPercent > 40 ? "bg-yellow-600" : "bg-red-700"}`}>
              <PiLightningFill />{dock.occupied && dock.batteryPercent !== null ? `${dock.batteryPercent}%` : "N/A"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
