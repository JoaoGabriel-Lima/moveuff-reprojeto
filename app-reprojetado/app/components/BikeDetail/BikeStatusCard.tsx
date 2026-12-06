"use client";

import Image from "next/image";
import { PiShieldCheckFill, PiWarningFill } from "react-icons/pi";

export default function BikeStatusCard({ bikeId }: { bikeId: string }) {
  return (
    <div className="outline-1 outline outline-[#31303a] shadow-sm bg-[#28272f] rounded-xl p-4 px-5 flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <div className="relative w-[40px] h-full">
          <Image
            src={
              bikeId.startsWith("P")
                ? "/bikeMoveUFFPurpleDark.png"
                : "/bikeMoveUFFYellow.png"
            }
            alt="Bicicleta"
            width={0}
            height={0}
            sizes="100vh"
            style={{ height: "100%", width: "auto" }}
          />
        </div>
        <div className="flex flex-col">
          <span className="font-semibold text-white">Bicicleta {bikeId}</span>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <PiShieldCheckFill className="text-green-400" />
          <span className="text-sm text-slate-300">Seguro</span>
        </div>
        <div className="flex items-center gap-2">
          <PiWarningFill className="text-amber-400" />
          <span className="text-sm text-slate-300">Alerta</span>
        </div>
      </div>
    </div>
  );
}
