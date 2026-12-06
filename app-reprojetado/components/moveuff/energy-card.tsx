"use client";

import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowUpRightIcon,
  CheckIcon,
} from "@/components/foundations/icons";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  fleetGeneration,
  formatWatts,
  type GenerationStatus,
} from "@/lib/moveuff/energy";
import {
  combineModels,
  historyFor,
  historyNow,
  solarModel,
} from "@/lib/moveuff/energy-history";
import { scenarioMinutesOfDay } from "@/lib/moveuff/format";
import type { StudyStation } from "@/lib/study/domain";
import { cx } from "@/utils/cx";
import { Sparkline } from "./energy-chart";
import { generationTextTone } from "./generation-status";

const RING = { size: 40, stroke: 3 } as const;
const RADIUS = (RING.size - RING.stroke) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const RING_TONE: Record<GenerationStatus, string> = {
  ok: "stroke-state-ok",
  low: "stroke-state-warn-fill",
  none: "stroke-state-crit",
};
const ICON = {
  ok: CheckIcon,
  low: AlertTriangleIcon,
  none: AlertCircleIcon,
} as const;

function GenerationRing({
  ratio,
  status,
}: {
  ratio: number;
  status: GenerationStatus;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const Icon = ICON[status];
  const filled = Math.min(1, Math.max(0, ratio)) * CIRCUMFERENCE;
  return (
    <span
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: RING.size, height: RING.size }}
    >
      <svg
        width={RING.size}
        height={RING.size}
        viewBox={`0 0 ${RING.size} ${RING.size}`}
        className="-rotate-90"
        aria-hidden
      >
        <circle
          cx={RING.size / 2}
          cy={RING.size / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={RING.stroke}
          className="stroke-background-tertiary-hover"
        />
        <circle
          cx={RING.size / 2}
          cy={RING.size / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={RING.stroke}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={ready ? CIRCUMFERENCE - filled : CIRCUMFERENCE}
          className={cx(
            "transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
            RING_TONE[status],
          )}
        />
      </svg>
      <Icon
        className={cx("absolute size-4", generationTextTone(status))}
        aria-hidden
      />
    </span>
  );
}

export function EnergyCard({
  stations,
  scenarioIso,
  hrefSuffix,
  className,
}: {
  stations: readonly StudyStation[];
  scenarioIso: string;
  hrefSuffix: string;
  className?: string;
}) {
  const generation = useMemo(() => fleetGeneration(stations), [stations]);
  const [realNow] = useState(() => Date.now());
  const minuteIso = scenarioIso.slice(0, 16);
  const series = useMemo(() => {
    const nowMs = historyNow(
      scenarioMinutesOfDay(minuteIso + ":00.000Z") ?? 12 * 60,
      realNow,
    );
    const total = combineModels(
      generation.stations.map((p) =>
        solarModel(p.watts, p.expectedW, nowMs, stations.indexOf(p.station)),
      ),
    );
    const history = historyFor(total, nowMs - 6 * 3_600_000, nowMs);
    return history.kind === "power" ? history.points : [];
  }, [generation.stations, stations, minuteIso, realNow]);
  if (generation.stations.length === 0) return null;

  const { status, problems, totalW, expectedW } = generation;
  const ratio = expectedW > 0 ? totalW / expectedW : 0;
  const headline =
    status === "ok"
      ? "Geração normal"
      : problems.length === 1
        ? `${problems[0].station.name.replace("Estação de ", "")} ${status === "none" ? "sem geração" : "abaixo do esperado"}`
        : `${problems.length} estações fora do esperado`;

  return (
    <Link
      href={`/gestao${hrefSuffix}`}
      data-study-id="energy-card"
      className={cx(
        "group flex items-center gap-4 rounded-2xl border border-border-button-default bg-background-primary-default px-4 py-2 outline-none",
        "transition-[border-color,box-shadow,transform] duration-150 ease-out hover:border-border-button-hover hover:shadow-dropdown active:scale-[0.98]",
        "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
        className,
      )}
    >
      <GenerationRing ratio={ratio} status={status} />
      <span className="flex shrink-0 flex-col max-md:min-w-0 max-md:shrink">
        <span className="whitespace-nowrap text-body-2-regular text-text-tertiary">
          Geração de energia
        </span>
        <span
          className={cx(
            "whitespace-nowrap text-body-medium max-md:whitespace-normal max-md:text-pretty",
            generationTextTone(status),
          )}
        >
          {headline}
        </span>
        <span className="whitespace-nowrap text-body-2-regular tabular-nums text-text-secondary">
          {formatWatts(totalW)} de {formatWatts(expectedW)}
          <span className="sr-only"> esperados. Abrir a Gestão</span>
        </span>
      </span>
      <Sparkline series={series} className="ml-auto shrink-0 max-sm:hidden" />
      <ArrowUpRightIcon
        className="size-4 shrink-0 text-foreground-icon-tertiary transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
