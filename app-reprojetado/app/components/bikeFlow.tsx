"use client";

import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { useTelemetry } from "@/providers/telemetry-provider";
import Image from "next/image";
import Link from "next/link";
import { BatteryCard } from "./batteryCard";
import { PiCellSignalHighBold, PiLightningFill } from "react-icons/pi";

type SelectableMapItem = StudyBikeSnapshot | StudyStation;

function BikeFlowContent({ bike }: { bike: StudyBikeSnapshot }) {
  const bikeAccent =
    bike.status === "attention" || bike.communication !== "normal";
  const statusLabel = bike.status === "attention" ? "Atenção" : "Normal";

  return (
    <>
      <div className="flex min-w-0 items-center gap-4">
        <div className="relative h-[44px] w-[66px] shrink-0">
          <Image
            src={
              bikeAccent
                ? "/bikeMoveUFFPurpleDark.png"
                : "/bikeMoveUFFYellow.png"
            }
            alt="Bicicleta"
            width={0}
            height={0}
            sizes="100vh"
            style={{ height: "100%", width: "auto", minWidth: "66px" }}
          />
        </div>
        <div className="flex min-w-0 flex-col dark:text-[#e9f2ff] text-[#213a5f]">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 truncate text-left font-semibold">
              {bike.label}
            </span>
            <PiCellSignalHighBold className="text-base text-amber-400" />
          </div>
          <div className="flex min-w-0 items-center text-xs font-normal">
            <span className="truncate text-slate-400 dark:text-slate-300">
              Cenário simulado
            </span>
            <span className="mx-1 text-slate-400 dark:text-slate-300">•</span>
            <span
              className={
                bike.status === "attention"
                  ? "text-amber-500 dark:text-amber-400"
                  : "text-green-600 dark:text-green-400"
              }
            >
              {statusLabel}
            </span>
          </div>
          <div className="mt-2 flex items-start gap-0.5 text-[11px] font-semibold flex-col">
            <div className="flex gap-1.5 items-center">
              <span
                className={`h-2 w-2 rounded-full ${
                  bike.status === "attention"
                    ? "bg-amber-400"
                    : "bg-emerald-400"
                }`}
              />
              <span
                className={
                  bike.status === "attention"
                    ? "text-amber-600 dark:text-amber-300"
                    : "text-emerald-600 dark:text-emerald-300"
                }
              >
                {bike.communication === "normal"
                  ? "Comunicação normal"
                  : "Comunicação degradada"}
              </span>
            </div>

            <span className="text-slate-400 dark:text-slate-400 font-medium">
              leitura {bike.lastReadingScenarioTime}
            </span>
          </div>
        </div>
      </div>
      <div className="relative w-full max-w-[40px] shrink-0">
        <BatteryCard battery={bike.batteryPercent} />
        {bike.communication === "normal" ? (
          <PiLightningFill className="absolute bottom-[-2px] right-[-7px] text-yellow-400" />
        ) : null}
      </div>
    </>
  );
}

export default function BikeFlow({
  bikeLog,
  selectedCenter,
  setSelectedCenter,
  styled = false,
  href,
}: Readonly<{
  bikeLog: StudyBikeSnapshot;
  selectedCenter?: SelectableMapItem | null;
  setSelectedCenter?: (bike: SelectableMapItem | null) => void;
  styled?: boolean;
  href?: string;
}>) {
  const { track } = useTelemetry();
  const isSelected =
    selectedCenter &&
    "batteryPercent" in selectedCenter &&
    selectedCenter.id === bikeLog.id;

  const className = `p-5 ${
    styled
      ? isSelected
        ? "bg-neutral-200 dark:bg-neutral-700"
        : "bg-neutral-100 dark:bg-[#363540] outline outline-1 outline-[#444351]"
      : isSelected
        ? "bg-neutral-200 dark:bg-neutral-700 dark:hover:bg-neutral-700 hover:bg-neutral-200"
        : "bg-neutral-100 dark:bg-neutral-800 dark:hover:bg-neutral-700 hover:bg-neutral-200"
  } rounded-2xl flex gap-4 justify-between cursor-pointer items-center transition-[background-color,transform] duration-150 ease-out active:scale-[0.985]`;

  if (href) {
    return (
      <Link
        href={href}
        className={className}
        data-study-id={`bike-card-${bikeLog.id}`}
        onClick={() =>
          track("bike_opened", `bike-card-${bikeLog.id}`, { source: "card" })
        }
      >
        <BikeFlowContent bike={bikeLog} />
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        track("map_marker_selected", `map-marker-${bikeLog.id}`, {
          source: "list",
        });
        if (!setSelectedCenter) return;
        setSelectedCenter(bikeLog);
      }}
      data-study-id={`bike-card-${bikeLog.id}`}
      className={className}
    >
      <BikeFlowContent bike={bikeLog} />
    </button>
  );
}
