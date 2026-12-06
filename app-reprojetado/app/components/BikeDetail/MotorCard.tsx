"use client";

import { PiCircleFill, PiGearSixFill, PiWarningFill } from "react-icons/pi";

export default function MotorCard({ bikeId }: { bikeId: string }) {
  return (
    <div className="outline-1 h-full outline outline-[#31303a] shadow-sm bg-[#28272f] rounded-xl p-4 px-5 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <PiGearSixFill className="text-white text-xl" />
        <span className="font-semibold text-white">Motor {bikeId}</span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <PiWarningFill className="text-amber-400" />
          <span className="text-sm text-slate-300">Falha</span>
        </div>
        <div className="flex items-center gap-2">
          <PiCircleFill className="text-green-400 text-xs" />
          <span className="text-sm text-slate-300">Ligado/ Desligado</span>
        </div>
      </div>
    </div>
  );
}
