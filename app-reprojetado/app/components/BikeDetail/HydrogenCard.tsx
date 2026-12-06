"use client";

import { PiFlaskFill, PiFlowArrowFill, PiWarningFill } from "react-icons/pi";

export default function HydrogenCard() {
  return (
    <div className="outline-1 outline outline-[#31303a] shadow-sm bg-[#28272f] rounded-xl p-4 px-5 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <PiFlaskFill className="text-white text-xl" />
        <span className="font-semibold text-white">Hidrogênio</span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <PiWarningFill className="text-amber-400" />
          <span className="text-sm text-slate-300">Falha</span>
        </div>
        <div className="bg-[#434252] rounded-lg p-4 flex flex-col gap-2">
          <span className="text-sm text-slate-300">Pressão: 15 bar</span>
          <span className="text-sm text-slate-300">Temperatura: 30°C</span>
          <span className="text-sm text-slate-300">Corrente CC: 5A</span>
          <span className="text-sm text-slate-300">Tensão: 48V</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm text-slate-400">Nível do Tanque</span>
          <div className="w-full bg-[#434252] rounded-full h-4">
            <div
              className="bg-cyan-400 h-4 rounded-full"
              style={{ width: "50%" }}
            />
          </div>
          <span className="text-xs text-slate-400">50%</span>
        </div>
        <div className="flex flex-col gap-2 mt-1">
          <div className="flex items-center gap-2">
            <PiFlowArrowFill className="text-yellow-400" />
            <span className="text-sm text-slate-300">Válvula do Tanque</span>
          </div>
          <div className="flex items-center gap-2">
            <PiFlowArrowFill className="text-yellow-400" />
            <span className="text-sm text-slate-300">Válvula do Step</span>
          </div>
        </div>
      </div>
    </div>
  );
}
