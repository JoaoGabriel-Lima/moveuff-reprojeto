"use client";

import { ChevronRightIcon, DownloadIcon } from "@/components/foundations/icons";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { ProgressBar } from "@/components/base/progress/progress";
import { FleetGeneration } from "@/components/moveuff/fleet-generation";
import { Card, Page, PageHeader } from "@/components/moveuff/page-header";
import { HYDROGEN_STATUS } from "@/components/moveuff/station-docks";
import { StatusChip } from "@/components/moveuff/status-chip";
import { fleetGeneration, formatWatts } from "@/lib/moveuff/energy";
import { energySummary, fleetCsv } from "@/lib/moveuff/fleet-export";
import { countFleet } from "@/lib/moveuff/fleet-state";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";
import { cx } from "@/utils/cx";

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl border border-border-button-default bg-background-primary-default px-4 py-4">
      <dt className="text-body-regular text-text-secondary">{label}</dt>
      <dd className="text-title-2-medium tabular-nums text-text-primary">
        {value}
      </dd>
      {hint ? (
        <dd className="text-body-2-regular text-text-tertiary">{hint}</dd>
      ) : null}
    </div>
  );
}

const USE_SEGMENTS = [
  { key: "inUse", label: "Em uso", tone: "bg-accent-line" },
  { key: "docked", label: "Nas estações", tone: "bg-accent-soft" },
  { key: "attention", label: "Em atenção", tone: "bg-state-warn-fill" },
  { key: "offline", label: "Sem comunicação", tone: "bg-state-offline" },
] as const;

const HYDROGEN_TONE = {
  ready: "bg-accent-line",
  low: "bg-state-warn-fill",
  refilling: "bg-state-info",
} as const;

const BATTERY_PREVIEW = 6;

export default function GestaoPage() {
  const snapshot = useStudySnapshot();
  const { sessionId } = useStudy();
  const { track } = useTelemetry();
  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  const counts = countFleet(snapshot.bikes, snapshot.stations);
  const energy = energySummary(snapshot.bikes);
  const generation = useMemo(
    () => fleetGeneration(snapshot.stations),
    [snapshot.stations],
  );
  const [allBatteries, setAllBatteries] = useState(false);
  const byBattery = [...snapshot.bikes].sort(
    (a, b) => a.batteryPercent - b.batteryPercent,
  );
  const totalBikes = Math.max(1, snapshot.bikes.length);
  const normal = generation.stations.filter((s) => s.status === "ok").length;
  const hydrogenStations = snapshot.stations.filter((s) => s.hydrogen);

  const exportCsv = () => {
    const blob = new Blob(
      ["﻿", fleetCsv(snapshot.bikes, snapshot.scenarioTime)],
      { type: "text/csv;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "frota-moveuff.csv";
    link.click();
    URL.revokeObjectURL(url);
    track("action_attempted", "fleet-export", {
      action: "export_csv",
      rows: snapshot.bikes.length,
    });
  };

  return (
    <Page routeId="route-management">
      <PageHeader
        title="Gestão"
        description="Se as estações de recarga estão gerando a energia esperada, como está o hidrogênio de cada uma, a bateria de cada bicicleta e como a frota está sendo usada agora."
        actions={
          <Button
            variant="secondary"
            leadingIcon={DownloadIcon}
            onClick={exportCsv}
            data-study-id="fleet-export"
          >
            Exportar CSV
          </Button>
        }
      />

      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat
          label="Geração agora"
          value={formatWatts(generation.totalW)}
          hint={`Esperado: ${formatWatts(generation.expectedW)}`}
        />
        <Stat
          label="Estações gerando bem"
          value={`${normal} de ${generation.stations.length}`}
          hint={
            generation.problems.length > 0
              ? `${generation.problems.length} precisam de atenção`
              : "Todas normais"
          }
        />
        <Stat
          label="Em uso"
          value={String(counts.inUse)}
          hint={`de ${snapshot.bikes.length} bicicletas`}
        />
        <Stat
          label="Bateria média"
          value={`${energy.average}%`}
          hint={
            energy.below20 > 0 ? `${energy.below20} abaixo de 20%` : undefined
          }
        />
      </dl>

      <Card
        title="Geração de energia"
        description="Todas as estações de recarga. O histórico é estimado a partir das leituras de agora."
      >
        <FleetGeneration
          stations={snapshot.stations}
          scenarioIso={snapshot.scenarioTime}
          sessionId={sessionId}
        />
      </Card>

      {hydrogenStations.length > 0 ? (
        <Card
          title="Hidrogênio por estação"
          description="Quanto há no tanque de cada estação de recarga e quantas bicicletas ainda dá para abastecer."
        >
          <ul className="flex flex-col" data-study-id="hydrogen-by-station">
            {hydrogenStations.map((station) => {
              const hydrogen = station.hydrogen!;
              const { level, label } = HYDROGEN_STATUS[hydrogen.status];
              return (
                <li
                  key={station.id}
                  className="border-b border-separator-border last:border-b-0"
                >
                  <Link
                    href={`/estacoes/${station.id}${suffix}`}
                    className="group -mx-2 flex flex-col gap-2 rounded-xl px-2 py-4 outline-none transition-colors duration-150 hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                  >
                    <span className="flex items-center justify-between gap-4 max-sm:flex-wrap max-sm:gap-y-2">
                      <span className="flex min-w-0 flex-col">
                        <span className="text-body-medium text-text-primary">
                          {station.name}
                        </span>
                        <span className="text-body-2-regular text-text-secondary">
                          {station.address}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <StatusChip level={level} label={label} />
                        <ChevronRightIcon
                          className="size-5 shrink-0 text-foreground-icon-tertiary transition-transform duration-150 group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      </span>
                    </span>
                    <span
                      className="relative block h-2 w-full overflow-hidden rounded-full bg-background-tertiary-hover"
                      role="img"
                      aria-label={`Tanque de hidrogênio em ${hydrogen.tankPercent}%`}
                    >
                      <span
                        className={cx(
                          "block h-full rounded-full transition-[width] duration-500 ease-out",
                          HYDROGEN_TONE[hydrogen.status],
                        )}
                        style={{ width: `${hydrogen.tankPercent}%` }}
                      />
                    </span>
                    <span className="text-body-2-regular tabular-nums text-text-secondary">
                      Tanque em {hydrogen.tankPercent}% · {hydrogen.refillsLeft}{" "}
                      {hydrogen.refillsLeft === 1
                        ? "abastecimento disponível"
                        : "abastecimentos disponíveis"}{" "}
                      · {hydrogen.pressureBar} bar
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Bateria por bicicleta"
          description={
            byBattery.length > BATTERY_PREVIEW && !allBatteries
              ? `As ${BATTERY_PREVIEW} com menos carga, de ${byBattery.length}.`
              : "Da mais baixa para a mais alta."
          }
        >
          <ul className="flex flex-col gap-4" data-study-id="battery-by-bike">
            {(allBatteries ? byBattery : byBattery.slice(0, BATTERY_PREVIEW)).map((bike) => (
              <li key={bike.id} className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <Link
                    href={`/bicicleta/${bike.id}${suffix}`}
                    className="min-w-0 truncate text-body-medium text-text-primary tabular-nums underline decoration-text-secondary/40 underline-offset-2 outline-none hover:decoration-text-primary focus-visible:decoration-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring rounded-sm"
                    data-study-id={`battery-bike-${bike.id}`}
                  >
                    {bike.label}
                  </Link>
                  <span aria-hidden className="shrink-0 text-body-medium text-text-secondary tabular-nums">
                    {bike.batteryPercent}%
                  </span>
                </div>
                <ProgressBar
                  aria-label={`Bateria da ${bike.label}`}
                  showValueLabel={false}
                  size="sm"
                  minValue={0}
                  maxValue={100}
                  value={bike.batteryPercent}
                  valueLabel={`${bike.batteryPercent}%`}
                />
              </li>
            ))}
          </ul>
          {byBattery.length > BATTERY_PREVIEW ? (
            <Button
              variant="secondary"
              size="small"
              className="self-start"
              onClick={() => setAllBatteries((v) => !v)}
              data-study-id="battery-toggle"
            >
              {allBatteries ? "Mostrar menos" : `Mostrar todas (${byBattery.length})`}
            </Button>
          ) : null}
        </Card>
        <Card title="Uso da frota agora">
          <div
            className="flex h-3 w-full overflow-hidden rounded-full bg-background-tertiary-hover"
            role="img"
            aria-label="Distribuição da frota por situação"
          >
            {USE_SEGMENTS.map((segment) => (
              <span
                key={segment.key}
                className={cx(
                  "h-full transition-[width] duration-500 ease-out",
                  segment.tone,
                )}
                style={{
                  width: `${(counts[segment.key] / totalBikes) * 100}%`,
                }}
              />
            ))}
          </div>
          <dl className="flex flex-col gap-2">
            {USE_SEGMENTS.map((segment) => (
              <div key={segment.key} className="flex items-center gap-2">
                <dt className="flex items-center gap-2 text-body-regular text-text-secondary">
                  <span
                    className={cx("size-2.5 rounded-full", segment.tone)}
                    aria-hidden
                  />
                  {segment.label}
                </dt>
                <dd className="ms-auto text-body-medium tabular-nums text-text-primary">
                  {counts[segment.key]}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </Page>
  );
}
