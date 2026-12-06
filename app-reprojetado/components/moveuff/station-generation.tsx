"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { formatWatts, type StationPower } from "@/lib/moveuff/energy";
import { formatKWh, historyFor, solarModel } from "@/lib/moveuff/energy-history";
import { ChartModeToggle, ChartTable, dailyTable, powerTable, type ChartMode } from "./chart-table";
import { EnergyAreaChart, EnergyDailyChart } from "./energy-chart";
import { GenerationPeriodBar, PeriodStat, useGenerationPeriod, windowFromQuery } from "./generation-period";
import { GenerationChip } from "./generation-status";

export function StationGeneration({ power, scenarioIso, seed = 0 }: { power: StationPower; scenarioIso: string; seed?: number }) {
  const params = useSearchParams();
  const period = useGenerationPeriod(scenarioIso, "station-generation-period", windowFromQuery(params));
  const { nowMs, startMs, endMs, periodName, label } = period;
  const model = useMemo(() => solarModel(power.watts, power.expectedW, nowMs, seed), [power.watts, power.expectedW, nowMs, seed]);
  const history = useMemo(() => historyFor(model, startMs, endMs), [model, startMs, endMs]);
  const [mode, setMode] = useState<ChartMode>("chart");

  const { summary } = history;
  const ratio = summary.expectedKWh > 0 ? Math.round((summary.kWh / summary.expectedKWh) * 100) : null;
  const ariaLabel = `Geração de energia ${periodName}, ${label}: ${formatKWh(summary.kWh)} gerados de ${formatKWh(summary.expectedKWh)} esperados`;

  return (
    <div className="flex flex-col gap-4" data-study-id="station-generation">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-title-2-medium tabular-nums text-text-primary">{formatWatts(power.watts)}</span>
        <GenerationChip status={power.status} />
        <span className="text-body-regular tabular-nums text-text-secondary">
          Esperado agora: {formatWatts(power.expectedW)} ({Math.round(power.ratio * 100)}%)
        </span>
      </div>

      <div className="border-t border-separator-border pt-4">
        <GenerationPeriodBar period={period} studyId="station-generation" />
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
        <PeriodStat label={`Gerado ${periodName}`} value={formatKWh(summary.kWh)} />
        <PeriodStat label="Esperado" value={formatKWh(summary.expectedKWh)} hint={ratio === null ? undefined : `${ratio}% gerado`} />
        <PeriodStat
          label={history.kind === "daily" ? "Melhor dia" : "Maior potência"}
          value={summary.peak ? (history.kind === "daily" ? formatKWh(summary.peak.value) : formatWatts(summary.peak.value)) : "—"}
          hint={summary.peak ? summary.peak.label : undefined}
        />
      </dl>

      <div className="flex flex-col gap-2">
        <div className="flex justify-end">
          <ChartModeToggle value={mode} onChange={setMode} />
        </div>
        {mode === "table" ? (
          <ChartTable
            label={ariaLabel}
            {...(history.kind === "daily" ? dailyTable(history.points) : powerTable(history.points))}
          />
        ) : history.kind === "daily" ? (
          <EnergyDailyChart days={history.points} height={196} ariaLabel={ariaLabel} />
        ) : (
          <EnergyAreaChart series={history.points} height={196} ariaLabel={ariaLabel} />
        )}
      </div>
    </div>
  );
}
