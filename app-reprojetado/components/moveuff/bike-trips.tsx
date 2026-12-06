"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "@/components/foundations/icons";
import { Button } from "@/components/base/buttons/button";
import { Slider } from "@/components/base/slider/slider";
import { formatDistance } from "@/lib/moveuff/geo";
import { loanFor, loanHistoryFor } from "@/lib/moveuff/loan";
import { filterLoans, type TripFilter } from "@/lib/moveuff/trip-filter";
import {
  LIVE_TRIP_ID,
  knownStreets,
  liveTripOf,
  pastTripOf,
  tripSummaryOf,
  type Trip,
  type TripSummary,
} from "@/lib/moveuff/trips";
import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { useTelemetry } from "@/providers/telemetry-provider";
import { cx } from "@/utils/cx";
import { TrajectoryMap } from "./trajectory-map-loader";
import { TripFilterBar } from "./trip-filter-bar";

const PLAY_STEP_MS = 90;

function LiveBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-accent-tint px-2 py-0.5 text-caption-1-semibold text-accent-ink">
      <span className="size-1.5 rounded-full bg-accent-line" aria-hidden />
      Ao vivo
    </span>
  );
}

function TripRow({
  trip,
  selected,
  onSelect,
}: {
  trip: TripSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      data-study-id={`trip-${trip.id}`}
      className={cx(
        "grid w-full cursor-pointer grid-cols-[1fr_auto] items-center gap-x-4 gap-y-0.5 rounded-xl px-4 py-2 text-start outline-none",
        "transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-border-focus-ring",
        selected
          ? "bg-accent-tint"
          : "hover:bg-row-hover active:bg-background-tertiary-default",
      )}
    >
      <span className="truncate text-body-medium tabular-nums text-text-primary">
        {trip.live
          ? `Desde ${trip.startClock}`
          : `${trip.startClock}–${trip.endClock}`}
        <span className="text-body-2-regular text-text-secondary">
          <span aria-hidden className="text-text-tertiary">
            {" "}
            ·{" "}
          </span>
          {trip.userCode}
        </span>
      </span>
      {trip.live ? (
        <LiveBadge />
      ) : (
        <span className="text-body-2-regular tabular-nums text-text-secondary">
          {trip.durationMin} min
        </span>
      )}
      <span className="col-span-2 text-pretty text-body-2-regular text-text-secondary">
        {trip.live ? (
          trip.fromStation ? (
            <>
              Saiu da <span className="whitespace-nowrap">{trip.fromStation}</span>
            </>
          ) : (
            "Em uso"
          )
        ) : (
          <>
            <span className="whitespace-nowrap">{trip.fromStation}</span> →{" "}
            <span className="whitespace-nowrap">{trip.toStation}</span>
          </>
        )}
      </span>
    </button>
  );
}

function Reading({
  label,
  value,
  title,
}: {
  label: string;
  value: string;
  title?: string;
}) {
  return (
    <div className="flex items-baseline gap-2" title={title}>
      <dt className="text-body-2-regular text-text-tertiary">{label}</dt>
      <dd className="text-body-medium tabular-nums text-text-primary">
        {value}
      </dd>
    </div>
  );
}

const ESTIMATED = "Estimado a partir das posições registradas.";

function TripView({ trip }: { trip: Trip }) {
  const { track } = useTelemetry();
  const last = trip.points.length - 1;
  const [index, setIndex] = useState(last);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!playing) return;
    timer.current = window.setInterval(() => {
      setIndex((i) => {
        if (i >= last) {
          setPlaying(false);
          return last;
        }
        return i + 1;
      });
    }, PLAY_STEP_MS);
    return () => window.clearInterval(timer.current);
  }, [playing, last]);

  const shown = trip.live ? last : Math.min(index, last);
  const point = trip.points[shown];
  const stopped =
    !trip.live && point.speedKmh === 0 && shown > 0 && shown < last;
  const speed = stopped ? "Parada" : `≈ ${Math.round(point.speedKmh)} km/h`;
  const battery = `${trip.live ? "" : "≈ "}${Math.round(point.batteryPercent)}%`;

  return (
    <div className="flex min-w-0 flex-col" data-study-id="trip-view">
      <div className="h-[420px] max-md:h-80">
        <TrajectoryMap
          path={trip.points.map((p) => p.position)}
          index={shown}
          live={trip.live}
          fitKey={trip.id}
        />
      </div>

      <div
        className="flex flex-col gap-2 border-t border-separator-border px-6 py-4"
        data-study-id="trip-player"
      >
        {trip.live ? (
          <div className="flex h-8 items-center gap-4">
            <LiveBadge />
            <span className="text-body-2-regular text-text-secondary">
              Posição atualizada em tempo real. O destino não é conhecido.
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <Button
              variant="secondary"
              size="small"
              iconOnly
              leadingIcon={playing ? PauseIcon : PlayIcon}
              aria-label={playing ? "Pausar" : "Reproduzir a viagem"}
              onClick={() => {
                if (!playing && index >= last) setIndex(0);
                setPlaying((p) => !p);
                track("action_attempted", "trip-play", {
                  action: playing ? "trip_pause" : "trip_play",
                  trip: trip.id,
                });
              }}
            />
            <span className="shrink-0 text-body-2-regular tabular-nums text-text-tertiary">
              {trip.startClock}
            </span>
            <div className="min-w-0 flex-1 px-2">
              <Slider
                aria-label="Momento da viagem"
                thumbLabel="Momento da viagem"
                showTooltip={false}
                minValue={0}
                maxValue={last}
                step={1}
                value={shown}
                onChange={(value) => {
                  setPlaying(false);
                  setIndex(value as number);
                }}
                onChangeEnd={() =>
                  track("action_attempted", "trajectory-scrub", {
                    action: "trajectory_scrub",
                    point: shown,
                    trip: trip.id,
                  })
                }
              />
            </div>
            <span className="shrink-0 text-body-2-regular tabular-nums text-text-tertiary">
              {trip.endClock}
            </span>
          </div>
        )}
        <dl
          className="flex flex-wrap items-baseline gap-x-6 gap-y-1"
          data-study-id="trip-stats"
        >
          {trip.live ? (
            <>
              <Reading
                label="Retirada"
                value={`${trip.startClock}, há ${trip.durationMin} min`}
              />
              <Reading
                label="Percorrido"
                value={formatDistance(trip.distanceM)}
              />
              <Reading label="Velocidade" value={speed} title={ESTIMATED} />
              <Reading label="Bateria" value={battery} />
            </>
          ) : (
            <>
              <Reading label="Horário" value={point.clock} />
              <Reading
                label="Percorrido"
                value={
                  shown === last
                    ? formatDistance(trip.distanceM)
                    : `${formatDistance(point.distanceM)} de ${formatDistance(trip.distanceM)}`
                }
              />
              <Reading label="Velocidade" value={speed} title={ESTIMATED} />
              <Reading label="Bateria" value={battery} title={ESTIMATED} />
            </>
          )}
        </dl>
      </div>
    </div>
  );
}

export function BikeTrips({
  bike,
  bikes,
  stations,
  scenarioIso,
  selectedId,
  onSelect,
  filter,
  onFilterChange,
}: {
  bike: StudyBikeSnapshot;
  bikes: readonly StudyBikeSnapshot[];
  stations: readonly StudyStation[];
  scenarioIso: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  filter: TripFilter;
  onFilterChange: (next: TripFilter) => void;
}) {
  const { track } = useTelemetry();
  const dayIso = `${scenarioIso.slice(0, 10)}T15:00:00.000Z`;
  const bikeId = bike.id;
  const loans = useMemo(
    () => loanHistoryFor({ id: bikeId }, stations),
    [bikeId, stations],
  );
  const streets = useMemo(() => knownStreets(bikes), [bikes.length]);
  const shown = useMemo(() => filterLoans(loans, filter), [loans, filter]);
  const groups = useMemo(() => {
    const out: { day: string; trips: TripSummary[] }[] = [];
    for (const loan of shown) {
      const trip = tripSummaryOf(loan, dayIso);
      const group = out[out.length - 1];
      if (group && group.day === trip.day) group.trips.push(trip);
      else out.push({ day: trip.day, trips: [trip] });
    }
    return out;
  }, [shown, dayIso]);

  const live = liveTripOf(bike, stations, scenarioIso);
  const loan = loanFor(bike, stations);
  const selectedLoan = loans.find((l) => l.id === selectedId) ?? null;
  const showLive =
    live !== null &&
    (selectedId === LIVE_TRIP_ID ||
      (selectedLoan === null && selectedId === null));
  const detailLoan = showLive ? null : (selectedLoan ?? shown[0] ?? null);
  const detail = useMemo(
    () =>
      detailLoan ? pastTripOf(detailLoan, stations, streets, dayIso) : null,
    [detailLoan, stations, streets, dayIso],
  );
  const selected: Trip | null = showLive ? live : (detail ?? live);

  const choose = (id: string) => {
    onSelect(id);
    track("semantic_click", `trip-${id}`, {
      source: "bike-trips",
      live: id === LIVE_TRIP_ID,
    });
  };

  return (
    <section
      className="flex flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default"
      data-study-id="bike-trips"
    >
      <div className="border-b border-separator-border px-4 py-4">
        <TripFilterBar
          filter={filter}
          onChange={onFilterChange}
          scenarioIso={scenarioIso}
          studyId="trip-filter"
        />
      </div>
      <div className="grid lg:grid-cols-[280px_1fr]">
        <nav
          aria-label="Viagens desta bicicleta"
          className="flex min-h-0 flex-col border-b border-separator-border lg:max-h-[520px] lg:border-e lg:border-b-0"
        >
          <div className="flex flex-col gap-1 p-2 pt-4">
            <h3 className="px-4 text-caption-1-semibold text-text-tertiary">
              Agora
            </h3>
            {live ? (
              <TripRow
                trip={live}
                selected={selected?.id === live.id}
                onSelect={() => choose(live.id)}
              />
            ) : (
              <p className="px-4 py-1 text-pretty text-body-2-regular text-text-secondary">
                {loan ? "Em uso, sem deslocamento." : "Na estação, sem viagem."}
              </p>
            )}
          </div>
          <div className="flex items-baseline justify-between gap-2 border-t border-separator-border px-6 pt-4 pb-1">
            <h3 className="text-caption-1-semibold text-text-tertiary">
              Viagens anteriores
            </h3>
            <span className="text-body-2-regular tabular-nums text-text-tertiary">
              {shown.length}
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {groups.length === 0 ? (
              <p className="px-4 py-4 text-pretty text-body-2-regular text-text-secondary">
                Nenhuma viagem com estes filtros.
              </p>
            ) : (
              groups.map((group) => (
                <div key={group.day} className="flex flex-col gap-0.5">
                  <h4 className="sticky top-0 z-10 bg-background-primary-default px-4 pt-4 pb-1 text-body-2-medium tabular-nums text-text-secondary">
                    {group.day}
                  </h4>
                  <ol className="flex flex-col gap-0.5">
                    {group.trips.map((trip) => (
                      <li key={trip.id}>
                        <TripRow
                          trip={trip}
                          selected={selected?.id === trip.id}
                          onSelect={() => choose(trip.id)}
                        />
                      </li>
                    ))}
                  </ol>
                </div>
              ))
            )}
          </div>
        </nav>
        {selected ? (
          <TripView key={selected.id} trip={selected} />
        ) : (
          <div className="flex min-h-[320px] items-center justify-center p-6 text-center text-body-regular text-text-secondary">
            Escolha uma viagem na lista. Se ela estiver vazia, amplie os dias ou
            limpe os filtros.
          </div>
        )}
      </div>
    </section>
  );
}
