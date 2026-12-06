"use client";

import { PiCircleFill, PiCpuFill, PiWarningFill } from "react-icons/pi";

export default function ControllerCard() {
  return (
    <div className="outline-1 outline outline-[#31303a] shadow-sm bg-[#28272f] rounded-xl p-4 px-5 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <PiCpuFill className="text-white text-xl" />
        <span className="font-semibold text-white">Controlador 1</span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <PiCircleFill className="text-green-400 text-xs" />
          <span className="text-sm text-slate-300">OK</span>
        </div>
        <div className="flex items-center gap-2">
          <PiWarningFill className="text-amber-400" />
          <span className="text-sm text-slate-300">Falha</span>
        </div>
      </div>
    </div>
  );
}
