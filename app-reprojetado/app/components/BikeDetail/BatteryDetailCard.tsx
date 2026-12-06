"use client";

import {
  PiBatteryFullFill,
  PiCircleFill,
  PiClockFill,
  PiWarningFill,
} from "react-icons/pi";

export default function BatteryDetailCard({ bikeId }: { bikeId: string }) {
  return (
    <div className="outline-1 h-full outline outline-[#31303a] shadow-sm bg-[#28272f] rounded-xl p-4 px-5 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <PiBatteryFullFill className="text-green-400 text-xl" />
        <span className="font-semibold text-white">Bateria {bikeId}</span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <PiWarningFill className="text-amber-400" />
          <span className="text-sm text-slate-300">Falha</span>
        </div>
        <div className="flex items-center gap-2">
          <PiClockFill className="text-slate-300" />
          <span className="text-sm text-slate-300">
            Tempo para recarga: 5h
          </span>
        </div>
        <div className="bg-[#434252] rounded-lg p-4 flex flex-col gap-2">
          <span className="text-sm text-slate-300">Corrente CC: 5A</span>
          <span className="text-sm text-slate-300">Tensão: 48V</span>
        </div>
        <div className="flex items-center gap-2">
          <PiCircleFill className="text-green-400 text-xs" />
          <span className="text-sm text-slate-300">Proteção SOC</span>
        </div>
      </div>
    </div>
  );
}
