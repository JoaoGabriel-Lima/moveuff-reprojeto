"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import type { StudyStation } from "@/lib/study/domain";
import { stationImage } from "./station-docks";
import { fleetGeneration, formatWatts } from "@/lib/moveuff/energy";
import {
  combineModels,
  formatKWh,
  historyFor,
  ratioSeries,
  solarModel,
} from "@/lib/moveuff/energy-history";
import { useTelemetry } from "@/providers/telemetry-provider";
import { cx } from "@/utils/cx";
import { ChartModeToggle, ChartTable, dailyTable, powerTable, ratioTable, type ChartMode } from "./chart-table";
import { EnergyAreaChart, EnergyDailyChart } from "./energy-chart";
import {
  STATION_COLORS,
  StationHeatmap,
  StationRatioChart,
  type StationLine,
} from "./fleet-energy-charts";
import {
  GenerationPeriodBar,
  PeriodStat,
  useGenerationPeriod,
  windowQuery,
} from "./generation-period";
import { GenerationChip } from "./generation-status";

type View = "total" | "stations";
const shortName = (name: string) => name.replace("Estação de ", "");

export function FleetGeneration({
  stations,
  scenarioIso,
  sessionId,
}: {
  stations: readonly StudyStation[];
  scenarioIso: string;
  sessionId: string | null;
}) {
  const router = useRouter();
  const { track } = useTelemetry();
  const [view, setView] = useState<View>("total");
  const [mode, setMode] = useState<ChartMode>("chart");
  const period = useGenerationPeriod(scenarioIso, "fleet-generation-period");
  const { nowMs, startMs, endMs, periodName, label } = period;
  const generation = useMemo(() => fleetGeneration(stations), [stations]);

  const perStation = useMemo(
    () =>
      generation.stations.map((power, colorIndex) => {
        const seed = stations.indexOf(power.station);
        return {
          power,
          colorIndex,
          model: solarModel(power.watts, power.expectedW, nowMs, seed),
        };
      }),
    [generation.stations, stations, nowMs],
  );
  const total = useMemo(
    () =>
      historyFor(combineModels(perStation.map((s) => s.model)), startMs, endMs),
    [perStation, startMs, endMs],
  );
  const histories = useMemo(
    () =>
      perStation.map((s) => ({
        ...s,
        history: historyFor(s.model, startMs, endMs),
      })),
    [perStation, startMs, endMs],
  );
  const lines: StationLine[] = useMemo(
    () =>
      histories.map(({ power, colorIndex, history }) => ({
        id: power.station.id,
        name: shortName(power.station.name),
        colorIndex,
        values: ratioSeries(history),
      })),
    [histories],
  );

  if (generation.stations.length === 0) return null;
  const multiple = generation.stations.length > 1;
  const shown: View = multiple ? view : "total";
  const { summary } = total;
  const ratio =
    summary.expectedKWh > 0
      ? Math.round((summary.kWh / summary.expectedKWh) * 100)
      : null;
  const ariaLabel = `Geração somada das estações ${periodName}, ${label}: ${formatKWh(summary.kWh)} gerados de ${formatKWh(summary.expectedKWh)} esperados`;
  const ratioAria = `Porcentagem do esperado por estação ${periodName}, ${label}: ${histories
    .map(
      ({ power, history }) =>
        `${shortName(power.station.name)} ${history.summary.expectedKWh > 0 ? Math.round((history.summary.kWh / history.summary.expectedKWh) * 100) : 0}%`,
    )
    .join(", ")}`;
  const stationHref = (id: string) =>
    `/estacoes/${id}?${windowQuery(period)}${sessionId ? `&studySession=${sessionId}` : ""}`;

  return (
    <div className="flex flex-col gap-4" data-study-id="fleet-generation">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-title-1-medium tabular-nums text-text-primary">
          {formatWatts(generation.totalW)}
        </span>
        <GenerationChip status={generation.status} />
        <span className="text-body-regular tabular-nums text-text-secondary">
          Esperado agora: {formatWatts(generation.expectedW)} (
          {generation.expectedW > 0
            ? Math.round((generation.totalW / generation.expectedW) * 100)
            : 0}
          %)
        </span>
      </div>

      <div className="border-t border-separator-border pt-4">
        <GenerationPeriodBar period={period} studyId="fleet-generation" />
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
        <PeriodStat
          label={`Gerado ${periodName}`}
          value={formatKWh(summary.kWh)}
        />
        <PeriodStat
          label="Esperado"
          value={formatKWh(summary.expectedKWh)}
          hint={ratio === null ? undefined : `${ratio}% gerado`}
        />
        <PeriodStat
          label={
            total.kind === "daily" ? "Melhor dia" : "Maior potência somada"
          }
          value={
            summary.peak
              ? total.kind === "daily"
                ? formatKWh(summary.peak.value)
                : formatWatts(summary.peak.value)
              : "—"
          }
          hint={summary.peak ? summary.peak.label : undefined}
        />
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {multiple ? (
          <SegmentedControl
            aria-label="Como ver a geração"
            selectedKeys={[shown]}
            onSelectionChange={(keys) => {
              const next = [...keys][0] as View | undefined;
              if (!next) return;
              setView(next);
              track("filter_changed", "fleet-generation-view", { view: next });
            }}
          >
            <SegmentedControlItem id="total">Total</SegmentedControlItem>
            <SegmentedControlItem id="stations">
              Por estação<span className="max-sm:hidden"> (% do esperado)</span>
            </SegmentedControlItem>
          </SegmentedControl>
        ) : null}
        <div className="ms-auto">
          <ChartModeToggle value={mode} onChange={setMode} />
        </div>
      </div>

      {mode === "table" ? (
        <ChartTable
          label={shown === "total" ? ariaLabel : ratioAria}
          {...(shown === "total"
            ? total.kind === "daily"
              ? dailyTable(total.points)
              : powerTable(total.points)
            : ratioTable(lines, total.points, total.kind === "daily" ? "Dia" : "Horário"))}
        />
      ) : shown === "total" ? (
        total.kind === "daily" ? (
          <EnergyDailyChart days={total.points} ariaLabel={ariaLabel} />
        ) : (
          <EnergyAreaChart series={total.points} ariaLabel={ariaLabel} />
        )
      ) : total.kind === "daily" ? (
        <StationHeatmap
          rows={lines}
          days={total.points}
          ariaLabel={ratioAria}
        />
      ) : (
        <StationRatioChart
          lines={lines}
          axis={total.points}
          ariaLabel={ratioAria}
        />
      )}

      <div className="overflow-hidden rounded-2xl border border-border-button-default">
        <Table
          aria-label={`Geração por estação ${periodName}`}
          className="bui-table-interactive"
          onRowAction={(key) => router.push(stationHref(String(key)))}
          data-study-id="generation-by-station"
        >
          <TableHeader>
            <TableColumn id="station" isRowHeader>
              Estação
            </TableColumn>
            <TableColumn id="now">Agora</TableColumn>
            <TableColumn id="kwh">Gerado no período</TableColumn>
            <TableColumn id="expected">Esperado</TableColumn>
            <TableColumn id="ratio">% do esperado</TableColumn>
          </TableHeader>
          <TableBody>
            {histories.map(({ power, colorIndex, history }) => {
              const pct =
                history.summary.expectedKWh > 0
                  ? Math.round(
                      (history.summary.kWh / history.summary.expectedKWh) * 100,
                    )
                  : null;
              return (
                <TableRow key={power.station.id} id={power.station.id}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <Image
                        src={stationImage(power.station)}
                        alt=""
                        width={24}
                        height={24}
                        unoptimized
                        className="size-6 shrink-0"
                      />
                      {multiple && shown === "stations" ? (
                        <span
                          className={cx(
                            "h-0.5 w-3 shrink-0 rounded-full",
                            STATION_COLORS[colorIndex % STATION_COLORS.length]
                              .bg,
                          )}
                          aria-hidden
                        />
                      ) : null}
                      <span className="text-body-medium text-text-primary">
                        {shortName(power.station.name)}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <GenerationChip status={power.status} />
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">
                      {formatKWh(history.summary.kWh)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">
                      {formatKWh(history.summary.expectedKWh)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">
                      {pct === null ? "—" : `${pct}%`}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
