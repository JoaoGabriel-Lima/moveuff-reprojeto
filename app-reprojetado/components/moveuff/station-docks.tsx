"use client";

import {
  BatteryChargeIcon,
  ChevronRightIcon,
} from "@/components/foundations/icons";
import Image from "next/image";
import { BIKE_ILLUSTRATION, bikeColorOf } from "@/lib/moveuff/bike-color";
import {
  ProgressBar,
  ProgressTrack,
} from "@/components/base/progress/progress";
import { levelOf, type FleetLevel } from "@/lib/moveuff/fleet-state";
import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { cx } from "@/utils/cx";
import { StatusChip } from "./status-chip";
import { GenerationChip } from "./generation-status";
import { formatWatts, stationPower } from "@/lib/moveuff/energy";

export const stationImage = (station: Pick<StudyStation, "docks">) =>
  station.docks.length > 0 ? "/rechargeableStation.svg" : "/lockStation1.svg";

export function StationHeader({
  station,
  size = 48,
  as: Heading = "h2",
}: {
  station: StudyStation;
  size?: number;
  as?: "h1" | "h2";
}) {
  return (
    <div className="flex items-center gap-4">
      <Image
        src={stationImage(station)}
        alt=""
        width={size}
        height={size}
        unoptimized
        className="shrink-0"
        style={{ width: size, height: size }}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <Heading className="text-headline-medium text-text-primary">
          {station.name}
        </Heading>
        <span className="text-body-regular text-text-secondary">
          {station.address}
        </span>
      </div>
    </div>
  );
}

export function StationOccupancy({ station }: { station: StudyStation }) {
  const used = station.capacity - station.available;
  return (
    <ProgressBar
      aria-label={`Vagas ocupadas na ${station.name}`}
      label="Ocupação"
      size="sm"
      minValue={0}
      maxValue={station.capacity}
      value={used}
      valueLabel={`${used} de ${station.capacity} vagas ocupadas, ${station.available} livres`}
    />
  );
}

export function BikeThumb({
  bike,
  className,
}: {
  bike: StudyBikeSnapshot;
  className?: string;
}) {
  return (
    <Image
      src={BIKE_ILLUSTRATION[bikeColorOf(bike.id)]}
      alt=""
      width={44}
      height={28}
      unoptimized
      className={cx("h-auto w-11 shrink-0", className)}
    />
  );
}

export function DockList({
  station,
  bikes,
  onOpenBike,
}: {
  station: StudyStation;
  bikes: readonly StudyBikeSnapshot[];
  onOpenBike: (bikeId: string, dock: number) => void;
}) {
  return (
    <ul
      className="moveuff-stagger flex flex-col gap-1"
      aria-label={`Docas da ${station.name}`}
    >
      {station.docks.map((dock) => {
        const bike = dock.bikeId
          ? bikes.find((b) => b.id === dock.bikeId)
          : undefined;
        const number = String(dock.dockNumber).padStart(2, "0");
        if (dock.occupied && bike) {
          return (
            <li key={dock.dockNumber}>
              <button
                type="button"
                onClick={() => onOpenBike(bike.id, dock.dockNumber)}
                data-study-id={`dock-${station.id}-${dock.dockNumber}`}
                className={cx(
                  "flex w-full cursor-pointer items-center gap-4 rounded-xl border border-border-button-default bg-background-primary-default px-4 py-2 text-start outline-none max-sm:gap-3 max-sm:px-3",
                  "transition-[background-color,transform] duration-150 ease-out active:scale-[0.99]",
                  "hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                )}
              >
                <span className="w-16 shrink-0 whitespace-nowrap text-body-2-medium text-text-tertiary max-sm:hidden">
                  Doca {number}
                </span>
                <BikeThumb bike={bike} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-body-2-medium text-text-tertiary sm:hidden">Doca {number}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-body-medium tabular-nums text-text-primary">
                      {bike.label}
                    </span>
                    <StatusChip level={levelOf(bike)} size="sm" />
                  </span>
                  <span className="flex items-center gap-2 text-body-2-regular tabular-nums text-text-secondary">
                    {dock.charging === true ? (
                      <>
                        <BatteryChargeIcon
                          className="size-4 shrink-0 text-state-ok"
                          aria-hidden
                        />
                        Carregando · {dock.batteryPercent ?? "—"}%
                      </>
                    ) : dock.charging === false ? (
                      <>Não está carregando · {dock.batteryPercent ?? "—"}%</>
                    ) : (
                      <>Bateria {dock.batteryPercent ?? "—"}%</>
                    )}
                  </span>
                </span>
                <ChevronRightIcon
                  className="size-5 shrink-0 text-foreground-icon-tertiary"
                  aria-hidden
                />
              </button>
            </li>
          );
        }
        return (
          <li
            key={dock.dockNumber}
            className="flex items-center gap-4 rounded-xl border border-dashed border-border-button-default px-4 py-2"
          >
            <span className="w-16 shrink-0 whitespace-nowrap text-body-2-medium text-text-tertiary">
              Doca {number}
            </span>
            <span className="text-body-regular text-text-secondary">Livre</span>
          </li>
        );
      })}
    </ul>
  );
}

export function LockStationNote({ station }: { station: StudyStation }) {
  return (
    <p className="text-pretty text-body-regular text-text-secondary">
      Estação de travas com {station.capacity} vagas, {station.available}{" "}
      livres. listadas aqui.
    </p>
  );
}

export function dockedBikes(
  station: StudyStation,
  bikes: readonly StudyBikeSnapshot[],
): StudyBikeSnapshot[] {
  return station.docks
    .filter((d) => d.occupied && d.bikeId)
    .map((d) => bikes.find((b) => b.id === d.bikeId))
    .filter((b): b is StudyBikeSnapshot => Boolean(b));
}

export const HYDROGEN_STATUS: Record<
  NonNullable<StudyStation["hydrogen"]>["status"],
  { level: FleetLevel; label: string }
> = {
  ready: { level: "ok", label: "Pronto para abastecer" },
  low: { level: "warn", label: "Hidrogênio baixo" },
  refilling: { level: "info", label: "Reabastecendo" },
};

function Meter({
  title,
  chip,
  value,
  ariaLabel,
  caption,
  fillClass,
  studyId,
}: {
  title?: string;
  chip?: React.ReactNode;
  value: number;
  ariaLabel: string;
  caption: React.ReactNode;
  fillClass?: string;
  studyId?: string;
}) {
  return (
    <div className="flex flex-col gap-2" data-study-id={studyId}>
      {title || chip ? (
        <div
          className={cx(
            "flex min-h-6 items-center gap-4",
            title ? "justify-between" : "justify-start",
          )}
        >
          {title ? (
            <span className="text-body-medium text-text-primary">{title}</span>
          ) : null}
          {chip}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
      >
        <ProgressTrack percentage={value} size="sm" className={fillClass} />
      </div>
      <span className="text-body-2-regular tabular-nums text-text-secondary">
        {caption}
      </span>
    </div>
  );
}

const GENERATION_FILL = {
  ok: undefined,
  low: "text-state-warn-fill",
  none: "text-state-crit",
} as const;
const HYDROGEN_FILL = {
  ready: undefined,
  low: "text-state-warn-fill",
  refilling: "text-state-info",
} as const;

export function StationHydrogenSummary({
  station,
  showTitle = false,
}: {
  station: StudyStation;
   showTitle?: boolean;
}) {
  const hydrogen = station.hydrogen;
  if (!hydrogen) return null;
  const { level, label } = HYDROGEN_STATUS[hydrogen.status];
  return (
    <Meter
      studyId={`hydrogen-${station.id}`}
      title={showTitle ? "Hidrogênio" : undefined}
      chip={<StatusChip level={level} label={label} />}
      value={hydrogen.tankPercent}
      ariaLabel={`Tanque de hidrogênio da ${station.name}`}
      fillClass={HYDROGEN_FILL[hydrogen.status]}
      caption={
        <>
          Tanque em {hydrogen.tankPercent}% · {hydrogen.refillsLeft}{" "}
          {hydrogen.refillsLeft === 1
            ? "abastecimento disponível"
            : "abastecimentos disponíveis"}{" "}
          · {hydrogen.pressureBar} bar
        </>
      }
    />
  );
}

export function StationMeters({ station }: { station: StudyStation }) {
  const used = station.capacity - station.available;
  const power = stationPower(station);
  return (
    <div className="flex flex-col gap-6">
      <Meter
        studyId={`occupancy-${station.id}`}
        title="Ocupação"
        value={station.capacity > 0 ? (used / station.capacity) * 100 : 0}
        ariaLabel={`Vagas ocupadas na ${station.name}`}
        caption={`${used} de ${station.capacity} vagas ocupadas, ${station.available} livres`}
      />
      {power ? (
        <Meter
          studyId={`generation-${station.id}`}
          title="Geração de energia"
          chip={<GenerationChip status={power.status} />}
          value={power.ratio * 100}
          ariaLabel={`Geração de energia da ${station.name}`}
          fillClass={GENERATION_FILL[power.status]}
          caption={`${formatWatts(power.watts)} de ${formatWatts(power.expectedW)} esperados (${Math.round(power.ratio * 100)}%)`}
        />
      ) : null}
      <StationHydrogenSummary station={station} showTitle />
    </div>
  );
}
