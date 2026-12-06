"use client";

import { ArrowLeftIcon } from "@/components/foundations/icons";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Card, EmptyState, Page } from "@/components/moveuff/page-header";
import { StatusChip } from "@/components/moveuff/status-chip";
import { StationGeneration } from "@/components/moveuff/station-generation";
import {
  BikeThumb,
  DockList,
  LockStationNote,
  StationHeader,
  StationHydrogenSummary,
  StationOccupancy,
  dockedBikes,
} from "@/components/moveuff/station-docks";
import { stationPower } from "@/lib/moveuff/energy";
import { levelOf } from "@/lib/moveuff/fleet-state";
import { distanceMeters, formatDistance } from "@/lib/moveuff/geo";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl border border-border-button-default bg-background-primary-default px-4 py-4">
      <dt className="text-body-regular text-text-secondary">{label}</dt>
      <dd className="text-title-2-medium tabular-nums text-text-primary">
        {value}
      </dd>
    </div>
  );
}

export default function StationPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const snapshot = useStudySnapshot();
  const { sessionId, setSelectedBikeId } = useStudy();
  const { track } = useTelemetry();
  const station = snapshot.stations.find((s) => s.id === params.id);
  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  if (!station) {
    return (
      <Page routeId="route-station-missing">
        <EmptyState title="Estação não encontrada.">
          Não há nenhuma estação com este endereço.{" "}
          <Link
            href={`/estacoes${suffix}`}
            className="text-accent-ink underline underline-offset-2"
          >
            Ver todas as estações
          </Link>
          .
        </EmptyState>
      </Page>
    );
  }

  const power = stationPower(station);
  const docked = dockedBikes(station, snapshot.bikes);
  const average = docked.length
    ? Math.round(
        docked.reduce((sum, b) => sum + b.batteryPercent, 0) / docked.length,
      )
    : null;
  const nearby = snapshot.bikes
    .filter((b) => !docked.includes(b))
    .map((bike) => ({
      bike,
      meters: distanceMeters(station.geoPosition, bike.geoPosition),
    }))
    .sort((a, b) => a.meters - b.meters)
    .slice(0, 4);

  const openBike = (bikeId: string, dock: number) => {
    track("semantic_click", `dock-${bikeId}`, {
      dock,
      source: "station-detail",
    });
    setSelectedBikeId(bikeId);
    router.push(`/operacao${suffix}`);
  };

  return (
    <Page routeId={`route-station-${station.id}`}>
      <div>
        <ButtonLink href={`/estacoes${suffix}`} data-study-id="nav-stations" variant="ghost" size="small" leadingIcon={ArrowLeftIcon}>
          Estações
        </ButtonLink>
      </div>
      <StationHeader station={station} size={64} as="h1" />
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Capacidade" value={String(station.capacity)} />
        <Stat label="Vagas livres" value={String(station.available)} />
        <Stat label="Bicicletas" value={String(docked.length)} />
        <Stat
          label="Bateria média"
          value={average === null ? "—" : `${average}%`}
        />
      </dl>
      <Card>
        <StationOccupancy station={station} />
      </Card>
      {power ? (
        <Card
          title="Geração de energia"
          description="Quanto esta estação solar gerou contra o que era esperado dela."
        >
          <StationGeneration
            power={power}
            scenarioIso={snapshot.scenarioTime}
            seed={snapshot.stations.indexOf(station)}
          />
        </Card>
      ) : null}
      {station.hydrogen ? (
        <Card
          title="Hidrogênio"
          description="Abastecimento das bicicletas nesta estação."
        >
          <StationHydrogenSummary station={station} />
        </Card>
      ) : null}
      <Card
        title="Docas"
        description={
          station.docks.length > 0
            ? "Clique em uma doca ocupada para abrir a bicicleta."
            : undefined
        }
      >
        {station.docks.length > 0 ? (
          <DockList
            station={station}
            bikes={snapshot.bikes}
            onOpenBike={openBike}
          />
        ) : (
          <LockStationNote station={station} />
        )}
      </Card>
      {nearby.length > 0 ? (
        <Card
          title="Bicicletas perto desta estação"
          description="Bicicletas que não estão encaixadas em nenhuma doca desta estação, da mais perto para a mais longe."
        >
          <ul className="flex flex-col">
            {nearby.map(({ bike, meters }) => (
              <li
                key={bike.id}
                className="border-b border-separator-border last:border-b-0"
              >
                <Link
                  href={`/bicicleta/${bike.id}${suffix}`}
                  className="flex items-center justify-between gap-4 rounded-lg px-2 py-2 outline-none transition-colors duration-150 hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <BikeThumb bike={bike} />
                    <span className="text-body-medium tabular-nums text-text-primary">
                      {bike.label}
                    </span>
                    <StatusChip level={levelOf(bike)} />
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-body-regular tabular-nums text-text-secondary">
                    {formatDistance(meters)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </Page>
  );
}
