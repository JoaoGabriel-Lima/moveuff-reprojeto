"use client";

import { ArrowLeftIcon, ChevronRightIcon } from "@/components/foundations/icons";
import Image from "next/image";
import { useEffect, useRef } from "react";
import {
  AccordionItem,
  Accordion,
} from "@/components/base/accordion/accordion";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import {
  CAUSE_LABEL,
  categoryOf,
  causeOf,
  levelOf,
  matchesFilter,
  type FleetFilter,
  type FleetLevel,
} from "@/lib/moveuff/fleet-state";
import { readingAgeMs } from "@/lib/moveuff/format";
import { bikeFactsOf } from "@/lib/moveuff/bike-facts";
import { remoteEffects, stateOf, stateText } from "@/lib/moveuff/operations";
import {
  buildOccurrence,
  compareOccurrences,
  type Occurrence,
} from "@/lib/moveuff/occurrence";
import type {
  StudyBikeSnapshot,
  StudyStation,
} from "@/lib/study/domain";
import { useStudy } from "@/providers/study-provider";
import { cx } from "@/utils/cx";
import { CauseIcon } from "./cause-icon";
import { DataAge } from "./data-age";
import { BikeFacts } from "./bike-facts";
import { BikeNotes } from "./bike-notes";
import { OccurrenceActions } from "./occurrence-actions";
import { OccurrenceDetail, Timeline, mergeTimeline } from "./occurrence-detail";
import { useOperations } from "./operations-provider";
import { RemoteActions } from "./remote-actions";
import { TechnicalTable } from "./technical-table";
import { DockList, LockStationNote, StationHeader, StationMeters, dockedBikes, stationImage } from "./station-docks";
import { useBikeEvidence } from "./use-bike-evidence";
import { StatusChip } from "./status-chip";
import { BIKE_ILLUSTRATION, bikeColorOf } from "@/lib/moveuff/bike-color";

const SECTION = "text-caption-1-semibold text-text-tertiary";

const TONE_TEXT: Record<FleetLevel, string> = {
  ok: "text-text-secondary",
  warn: "text-state-warn",
  crit: "text-state-crit",
  info: "text-state-info",
  offline: "text-state-offline",
};

function BikeImage({ bikeId, size }: { bikeId: string; size: number }) {
  const height = Math.round((size * 333) / 527);
  return (
    <Image
      src={BIKE_ILLUSTRATION[bikeColorOf(bikeId)]}
      alt=""
      width={size}
      height={height}
      unoptimized
      draggable={false}
      className="shrink-0"
      style={{ width: size, height }}
    />
  );
}

function BikeRow({
  bike,
  scenarioIso,
  onSelect,
  onHover,
  stateLabel,
}: {
  bike: StudyBikeSnapshot;
  scenarioIso: string;
  onSelect: (b: StudyBikeSnapshot) => void;
  onHover?: (id: string | null) => void;
  stateLabel?: string;
}) {
  const level = levelOf(bike);
  const cause = causeOf(bike);
  return (
    <button
      type="button"
      onClick={() => onSelect(bike)}
      onMouseEnter={() => onHover?.(bike.id)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(bike.id)}
      onBlur={() => onHover?.(null)}
      data-study-id={`panel-bike-${bike.id}`}
      className={cx(
        "flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-transparent p-3 text-start outline-none transition-colors duration-150",
        "hover:bg-row-hover active:bg-background-primary-active",
        "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
      )}
    >
      <BikeImage bikeId={bike.id} size={52} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="text-body-medium tabular-nums text-text-primary">
              {bike.label}
            </span>
            <StatusChip level={level} size="sm" />
          </span>
          <DataAge
            compact
            ageMs={readingAgeMs(bike.lastReadingScenarioTime, scenarioIso)}
            className="ml-auto shrink-0 whitespace-nowrap max-sm:hidden"
          />
        </span>
        <span
          className={cx(
            "flex items-center gap-1.5 text-body-2-regular text-pretty",
            TONE_TEXT[level],
          )}
        >
          <CauseIcon cause={cause} className="size-4 shrink-0" />
          {CAUSE_LABEL[cause]}
        </span>
        <DataAge
          ageMs={readingAgeMs(bike.lastReadingScenarioTime, scenarioIso)}
          className="whitespace-nowrap text-body-2-regular sm:hidden"
        />
        {stateLabel ? (
          <span className="text-body-2-medium text-accent-ink">
            {stateLabel}
          </span>
        ) : null}
      </span>
      <ChevronRightIcon
        className="size-5 shrink-0 text-foreground-icon-tertiary"
        aria-hidden
      />
    </button>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-separator-border py-2 last:border-b-0 max-sm:flex-col max-sm:items-start max-sm:gap-0.5">
      <dt className="text-body-regular text-text-secondary">{label}</dt>
      <dd className="text-end text-body-medium text-text-primary max-sm:text-start">
        {children}
      </dd>
    </div>
  );
}

function BikeSummary({
  bike,
  bikes,
  stations,
  scenarioIso,
  hrefSuffix,
}: {
  bike: StudyBikeSnapshot;
  bikes: readonly StudyBikeSnapshot[];
  stations: readonly StudyStation[];
  scenarioIso: string;
  hrefSuffix: string;
}) {
  const level = levelOf(bike);
  const { runtime } = useStudy();
  const { state: ops } = useOperations();
  const effects = remoteEffects(ops, bike.id);
  useBikeEvidence(bike, "panel");
  const events = mergeTimeline(runtime.getBikeEvents(bike.id), []);
  const noteCount = ops.notes.filter((n) => n.bikeId === bike.id && !n.deletedAtIso).length;
  const occurrence = buildOccurrence(bike, {
    bikes,
    stations,
    events: runtime.getBikeEvents(bike.id),
    scenarioIso,
  });
  const loanHref = `/bicicleta/${bike.id}${hrefSuffix}${hrefSuffix ? "&" : "?"}aba=uso`;
  const messageHref = `/mensagens${hrefSuffix}${hrefSuffix ? "&" : "?"}bike=${bike.id}`;
  const facts = (
    <BikeFacts
      facts={bikeFactsOf(bike, bikes, stations)}
      loanHref={loanHref}
      messageHref={messageHref}
      showOthers={false}
      showFaultCode={occurrence !== null}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <BikeImage bikeId={bike.id} size={80} />
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-headline-medium tabular-nums text-text-primary">
            {bike.label}
          </h2>
          <StatusChip level={level} className="self-start" />
        </div>
      </div>

      {occurrence ? (
        <OccurrenceDetail
          occurrence={occurrence}
          current={stateOf(ops, bike.id)}
          log={ops.log.filter((l) => l.bikeId === bike.id)}
          actions={<OccurrenceActions bike={bike} occurrence={occurrence} />}
          facts={facts}
        />
      ) : (
        <>
          {facts}
          <RemoteActions bike={bike} />
        </>
      )}

      <Accordion>
        {occurrence ? null : (
          <AccordionItem
            id="eventos"
            title="Eventos recentes"
            description={
              events.length === 0
                ? "Nenhum evento registrado"
                : `${events.length} ${events.length === 1 ? "registro" : "registros"} · último às ${events[0].time}`
            }
          >
            {events.length === 0 ? (
              <p className="text-body-regular text-text-secondary">Nenhum evento registrado para esta bicicleta.</p>
            ) : (
              <Timeline items={events} />
            )}
          </AccordionItem>
        )}
        <AccordionItem
          id="observacoes"
          title="Observações"
          description={noteCount === 0 ? "Nenhuma ainda" : `${noteCount} ${noteCount === 1 ? "observação" : "observações"}`}
        >
          <BikeNotes bike={bike} heading={false} />
        </AccordionItem>
        <AccordionItem id="tecnicos" title="Dados técnicos">
          <TechnicalTable bike={bike} effects={effects} />
        </AccordionItem>
      </Accordion>
    </div>
  );
}

function StationSummary({
  station,
  bikes,
  onOpenBike,
}: {
  station: StudyStation;
  bikes: readonly StudyBikeSnapshot[];
  onOpenBike: (bikeId: string, dock: number) => void;
}) {
  const docked = dockedBikes(station, bikes);
  return (
    <div className="flex flex-col gap-4" data-study-id={`station-panel-${station.id}`}>
      <StationHeader station={station} />
      <StationMeters station={station} />
      <dl className="flex flex-col">
        {station.docks.length > 0 ? (
          <Field label="Bicicletas na estação">
            <span className="tabular-nums">{docked.length}</span>
            {docked.length > 0 ? <span className="ms-2 text-body-regular text-text-secondary">{docked.map((b) => b.label).join(", ")}</span> : null}
          </Field>
        ) : null}
      </dl>
      {station.docks.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className={SECTION}>Docas</h3>
          <DockList station={station} bikes={bikes} onOpenBike={onOpenBike} />
        </section>
      ) : (
        <LockStationNote station={station} />
      )}
    </div>
  );
}

function StationRow({ station, onSelect, onHover }: { station: StudyStation; onSelect: (s: StudyStation) => void; onHover?: (id: string | null) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(station)}
      onMouseEnter={() => onHover?.(station.id)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(station.id)}
      onBlur={() => onHover?.(null)}
      data-study-id={`panel-station-${station.id}`}
      className={cx(
        "moveuff-row flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-transparent text-start outline-none",
        "transition-[background-color,transform] duration-150 ease-out active:scale-[0.99]",
        "hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring",
      )}
    >
      <Image src={stationImage(station)} alt="" width={44} height={44} unoptimized className="size-11 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-body-medium text-text-primary">{station.name}</span>
        <span className="text-body-2-regular tabular-nums text-text-secondary">
          {station.available} de {station.capacity} vagas livres
        </span>
      </span>
      <ChevronRightIcon className="size-5 shrink-0 text-foreground-icon-tertiary" aria-hidden />
    </button>
  );
}

export function OperationPanel({
  bikes,
  stations,
  scenarioIso,
  filter,
  selectedBike,
  selectedStation,
  hrefSuffix,
  onSelectBike,
  onSelectStation,
  onBack,
  onHoverBike,
  onHoverStation,
}: {
  bikes: readonly StudyBikeSnapshot[];
  stations: readonly StudyStation[];
  scenarioIso: string;
  filter: FleetFilter;
  selectedBike: StudyBikeSnapshot | null;
  selectedStation: StudyStation | null;
  hrefSuffix: string;
  onSelectBike: (bike: StudyBikeSnapshot) => void;
  onSelectStation: (station: StudyStation) => void;
  onBack: () => void;
  onHoverBike?: (id: string | null) => void;
  onHoverStation?: (id: string | null) => void;
}) {
  const { state: ops } = useOperations();
  const { runtime } = useStudy();
  const detail = selectedBike ?? selectedStation;
  const detailKey = selectedBike ? `panel-bike-${selectedBike.id}` : selectedStation ? `panel-station-${selectedStation.id}` : null;

  const panelRef = useRef<HTMLElement>(null);
  const lastDetail = useRef<string | null>(null);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    if (detailKey) {
      const heading = panel.querySelector<HTMLElement>("h2");
      heading?.setAttribute("tabindex", "-1");
      heading?.focus();
    } else if (lastDetail.current) {
      panel.querySelector<HTMLElement>(`[data-study-id="${lastDetail.current}"]`)?.focus();
    }
    lastDetail.current = detailKey;
  }, [detailKey]);
  const openBikeById = (id: string) => {
    const bike = bikes.find((b) => b.id === id);
    if (bike) onSelectBike(bike);
  };
  const visible = bikes.filter((b) => matchesFilter(filter, b, stations));
  const occurrences = new Map<string, Occurrence>();
  for (const bike of visible) {
    const occurrence = buildOccurrence(bike, {
      bikes,
      stations,
      events: runtime.getBikeEvents(bike.id),
      scenarioIso,
    });
    if (occurrence) occurrences.set(bike.id, occurrence);
  }
  const isResolved = (id: string) =>
    stateOf(ops, id as StudyBikeSnapshot["id"]) === "resolved";
  const withOccurrence = visible
    .filter((b) => occurrences.has(b.id))
    .sort((a, b) =>
      compareOccurrences(occurrences.get(a.id)!, occurrences.get(b.id)!),
    );
  const open = withOccurrence.filter((b) => !isResolved(b.id));
  const resolved = withOccurrence.filter((b) => isResolved(b.id));
  const rest = visible.filter((b) => !occurrences.has(b.id));
  const rowState = (bike: StudyBikeSnapshot) => {
    const text = stateText(ops, bike.id);
    return text === "Nova" ? undefined : text;
  };

  return (
    <section
      ref={panelRef}
      aria-label={detail ? "Detalhe" : "Ocorrências e bicicletas"}
      data-study-id="operation-panel"
      className="flex min-h-0 w-full flex-col [&_h2]:outline-none gap-4 overflow-y-auto rounded-3xl border border-border-button-default bg-background-primary-default p-4 xl:w-[25rem] xl:shrink-0"
    >
      {detail ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="small"
              leadingIcon={ArrowLeftIcon}
              onClick={onBack}
              data-study-id="panel-back"
            >
              Voltar
            </Button>
            {selectedBike ? (
              <ButtonLink href={`/bicicleta/${selectedBike.id}${hrefSuffix}`} data-study-id={`open-bike-${selectedBike.id}`} variant="secondary" size="small" trailingIcon={ChevronRightIcon}>
                Ver detalhes
              </ButtonLink>
            ) : selectedStation ? (
              <ButtonLink href={`/estacoes/${selectedStation.id}${hrefSuffix}`} data-study-id={`open-station-${selectedStation.id}`} variant="secondary" size="small" trailingIcon={ChevronRightIcon}>
                Ver estação
              </ButtonLink>
            ) : null}
          </div>
          {selectedBike ? (
            <BikeSummary
              bike={selectedBike}
              bikes={bikes}
              stations={stations}
              scenarioIso={scenarioIso}
              hrefSuffix={hrefSuffix}
            />
          ) : selectedStation ? (
            <StationSummary station={selectedStation} bikes={bikes} onOpenBike={openBikeById} />
          ) : null}
        </>
      ) : (
        <>
          <section className="flex flex-col gap-1">
            <h2 className={SECTION}>Ocorrências abertas ({open.length})</h2>
            {open.length === 0 ? (
              <p className="py-2 text-body-regular text-text-secondary">
                {filter !== "all"
                  ? "Nenhuma ocorrência neste filtro."
                  : resolved.length > 0
                    ? "Nenhuma ocorrência aberta."
                    : `Nenhuma ocorrência aberta. As ${bikes.length} bicicletas estão comunicando normalmente.`}
              </p>
            ) : (
              open.map((bike) => (
                <BikeRow
                  key={bike.id}
                  bike={bike}
                  scenarioIso={scenarioIso}
                  onSelect={onSelectBike}
                  onHover={onHoverBike}
                  stateLabel={rowState(bike)}
                />
              ))
            )}
          </section>
          {resolved.length > 0 ? (
            <section className="flex flex-col gap-1">
              <h2 className={SECTION}>Resolvidas ({resolved.length})</h2>
              {resolved.map((bike) => (
                <BikeRow
                  key={bike.id}
                  bike={bike}
                  scenarioIso={scenarioIso}
                  onSelect={onSelectBike}
                  onHover={onHoverBike}
                  stateLabel={rowState(bike)}
                />
              ))}
            </section>
          ) : null}
          <section className="flex flex-col gap-1">
            <h2 className={SECTION}>Bicicletas ({rest.length})</h2>
            {rest.length === 0 ? (
              <p className="py-2 text-body-regular text-text-secondary">
                Nenhuma bicicleta neste filtro.
              </p>
            ) : (
              rest.map((bike) => (
                <BikeRow
                  key={bike.id}
                  bike={bike}
                  scenarioIso={scenarioIso}
                  onSelect={onSelectBike}
                  onHover={onHoverBike}
                />
              ))
            )}
          </section>
          {filter === "all" ? (
            <section className="flex flex-col gap-1">
              <h2 className={SECTION}>Estações ({stations.length})</h2>
              {stations.map((station) => (
                <StationRow key={station.id} station={station} onSelect={onSelectStation} onHover={onHoverStation} />
              ))}
            </section>
          ) : null}
        </>
      )}
    </section>
  );
}
