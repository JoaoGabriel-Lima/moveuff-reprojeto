"use client";

import { ChevronRightIcon } from "@/components/foundations/icons";
import Link from "next/link";
import { Page, PageHeader } from "@/components/moveuff/page-header";
import { StationHeader, StationOccupancy, dockedBikes } from "@/components/moveuff/station-docks";
import { cx } from "@/utils/cx";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";

export default function EstacoesPage() {
  const snapshot = useStudySnapshot();
  const { sessionId } = useStudy();
  const suffix = sessionId ? `?studySession=${sessionId}` : "";

  return (
    <Page routeId="route-stations">
      <PageHeader title="Estações" description="Recarga e travas. Abra uma estação para ver cada doca e a bicicleta que a ocupa." />
      <ul className="moveuff-stagger grid gap-4 md:grid-cols-2">
        {snapshot.stations.map((station) => {
          const docked = dockedBikes(station, snapshot.bikes);
          return (
            <li key={station.id}>
              <Link
                href={`/estacoes/${station.id}${suffix}`}
                data-study-id={`station-${station.id}`}
                className={cx(
                  "group flex h-full flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-6 outline-none",
                  "transition-[border-color,transform,box-shadow] duration-150 ease-out",
                  "hover:border-border-button-hover hover:shadow-dropdown active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <StationHeader station={station} />
                  <ChevronRightIcon className="mt-1 size-5 shrink-0 text-foreground-icon-tertiary transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                </div>
                <StationOccupancy station={station} />
                <p className="text-body-regular text-text-secondary">
                  {station.docks.length > 0
                    ? docked.length > 0
                      ? `Bicicletas: ${docked.map((b) => b.label).join(", ")}.`
                      : "Nenhuma bicicleta nas docas."
                    : `Estação de travas: ${station.available} das ${station.capacity} vagas livres.`}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
