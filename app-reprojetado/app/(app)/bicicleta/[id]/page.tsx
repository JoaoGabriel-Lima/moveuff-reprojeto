"use client";

import { BIKE_ILLUSTRATION, bikeColorOf } from "@/lib/moveuff/bike-color";
import { ArrowLeftIcon } from "@/components/foundations/icons";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Tab, TabList, TabPanel, Tabs } from "@/components/base/tabs/tabs";
import { BikeNotes } from "@/components/moveuff/bike-notes";
import { CauseIcon } from "@/components/moveuff/cause-icon";
import { DataAge } from "@/components/moveuff/data-age";
import { EmptyState, Page } from "@/components/moveuff/page-header";
import { BikeFacts } from "@/components/moveuff/bike-facts";
import { LoanCard } from "@/components/moveuff/loan-card";
import { LoanHistory } from "@/components/moveuff/loan-history";
import { OccurrenceActions } from "@/components/moveuff/occurrence-actions";
import { OccurrenceDetail } from "@/components/moveuff/occurrence-detail";
import { useOperations } from "@/components/moveuff/operations-provider";
import { RemoteActions } from "@/components/moveuff/remote-actions";
import { StatusChip } from "@/components/moveuff/status-chip";
import { TechnicalTable } from "@/components/moveuff/technical-table";
import { BikeTrips } from "@/components/moveuff/bike-trips";
import { useBikeEvidence } from "@/components/moveuff/use-bike-evidence";
import { CALL_STATUS_LABEL, remoteEffects, stateOf } from "@/lib/moveuff/operations";
import { CAUSE_LABEL, causeOf, levelOf } from "@/lib/moveuff/fleet-state";
import { readingAgeMs, scenarioClock } from "@/lib/moveuff/format";
import { bikeFactsOf } from "@/lib/moveuff/bike-facts";
import { loanFor } from "@/lib/moveuff/loan";
import { LIVE_TRIP_ID } from "@/lib/moveuff/trips";
import { DEFAULT_TRIP_FILTER, type TripFilter } from "@/lib/moveuff/trip-filter";
import { buildOccurrence } from "@/lib/moveuff/occurrence";
import type { BikeId, StudyBikeSnapshot } from "@/lib/study/domain";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";

const SECTION = "text-caption-1-semibold text-text-tertiary";

function BikeScreen({ bike, hrefSuffix }: { bike: StudyBikeSnapshot; hrefSuffix: string }) {
  const snapshot = useStudySnapshot();
  const { runtime } = useStudy();
  const { state: ops } = useOperations();
  useBikeEvidence(bike, "detail");

  const level = levelOf(bike);
  const cause = causeOf(bike);
  const occurrence = buildOccurrence(bike, {
    bikes: snapshot.bikes,
    stations: snapshot.stations,
    events: runtime.getBikeEvents(bike.id),
    scenarioIso: snapshot.scenarioTime,
  });
  const loan = loanFor(bike, snapshot.stations);
  const effects = remoteEffects(ops, bike.id);
  const facts = bikeFactsOf(bike, snapshot.bikes, snapshot.stations);
  const messageHref = `/mensagens${hrefSuffix}${hrefSuffix ? "&" : "?"}bike=${bike.id}`;
  const [tab, setTab] = useState("geral");
  const [tripId, setTripId] = useState<string | null>(null);
  const [tripFilter, setTripFilter] = useState<TripFilter>(DEFAULT_TRIP_FILTER);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("aba");
    if (wanted === "uso" || wanted === "trajeto" || wanted === "tecnico" || wanted === "manutencao") setTab(wanted);
    if (params.get("viagem")) setTripId(params.get("viagem"));
  }, []);
  const openTrip = (id: string) => {
    setTripId(id);
    setTab("trajeto");
  };
  const hasLiveTrip = loan !== null && (bike.geoRoute?.length ?? 0) > 1;
  const calls = ops.calls.filter((c) => c.bikeId === bike.id);

  return (
    <Page routeId={`route-bike-${bike.id}`}>
      <div>
        <ButtonLink href={`/operacao${hrefSuffix}`} data-study-id="nav-operation" variant="ghost" size="small" leadingIcon={ArrowLeftIcon}>
          Operação
        </ButtonLink>
      </div>
      <header className="flex items-center gap-4">
        <Image
          src={BIKE_ILLUSTRATION[bikeColorOf(bike.id)]}
          alt=""
          width={96}
          height={61}
          unoptimized
          className="h-auto w-24 shrink-0 max-md:w-16"
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-title-2-medium tabular-nums text-text-primary">{bike.label}</h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <StatusChip level={level} />
            <span className="flex items-center gap-2 text-body-regular text-text-secondary max-md:flex-wrap max-md:gap-y-0">
              <CauseIcon cause={cause} className="size-4" />
              {CAUSE_LABEL[cause]}
              <span aria-hidden>·</span>
              <DataAge ageMs={readingAgeMs(bike.lastReadingScenarioTime, snapshot.scenarioTime)} />
            </span>
          </div>
        </div>
      </header>

      <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(String(key))}>
        <TabList aria-label="Seções da bicicleta">
          <Tab id="geral">Visão geral</Tab>
          <Tab id="uso">Uso</Tab>
          <Tab id="trajeto">Trajeto</Tab>
          <Tab id="tecnico">Técnico</Tab>
          <Tab id="manutencao">Manutenção</Tab>
        </TabList>

        <TabPanel id="geral" className="flex flex-col gap-4">
          <h2 className="sr-only">Visão geral</h2>
          {occurrence ? (
            <OccurrenceDetail
              occurrence={occurrence}
              current={stateOf(ops, bike.id)}
              log={ops.log.filter((l) => l.bikeId === bike.id)}
              actions={<OccurrenceActions bike={bike} occurrence={occurrence} />}
              facts={<BikeFacts facts={facts} onLoanHistory={() => setTab("uso")} messageHref={messageHref} showFaultCode />}
            />
          ) : (
            <>
              <p className="rounded-2xl border border-border-button-default bg-background-secondary-default p-4 text-body-regular text-text-secondary">
                Sem ocorrência aberta para esta bicicleta.
              </p>
              <BikeFacts facts={facts} onLoanHistory={() => setTab("uso")} messageHref={messageHref} />
              <RemoteActions bike={bike} />
            </>
          )}
        </TabPanel>

        <TabPanel id="uso" className="flex flex-col gap-4">
          <LoanCard bike={bike} loan={loan} onOpenTrip={hasLiveTrip ? () => openTrip(LIVE_TRIP_ID) : undefined} />
          <LoanHistory bike={bike} stations={snapshot.stations} scenarioIso={snapshot.scenarioTime} filter={tripFilter} onFilterChange={setTripFilter} onOpenTrip={openTrip} />
        </TabPanel>

        <TabPanel id="trajeto" className="flex flex-col gap-4">
          <BikeTrips bike={bike} bikes={snapshot.bikes} stations={snapshot.stations} scenarioIso={snapshot.scenarioTime} selectedId={tripId} onSelect={setTripId} filter={tripFilter} onFilterChange={setTripFilter} />
        </TabPanel>

        <TabPanel id="tecnico" className="flex flex-col gap-4">
          <h2 className={SECTION}>Dados técnicos</h2>
          <TechnicalTable bike={bike} effects={effects} />
        </TabPanel>

        <TabPanel id="manutencao" className="flex flex-col gap-6">
          <section className="flex flex-col gap-2" data-study-id="maintenance-history">
            <h2 className={SECTION}>Chamados e manutenção</h2>
            {calls.length === 0 ? (
              <p className="text-body-regular text-text-secondary">Nenhum chamado ou registro de manutenção para esta bicicleta.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {calls.map((call) => (
                  <li key={call.id} className="flex flex-col gap-0.5 rounded-xl border border-border-button-default bg-background-primary-default p-4">
                    <span className="text-body-medium text-text-primary">
                      <span className="tabular-nums">{call.id}</span> · {CALL_STATUS_LABEL[call.status]}
                    </span>
                    <span className="text-body-2-regular text-text-secondary">
                      Aberto às <span className="tabular-nums">{scenarioClock(call.createdAtIso)}</span>
                      {call.hypothesisTitle ? ` · Hipótese: ${call.hypothesisTitle}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <BikeNotes bike={bike} />
        </TabPanel>
      </Tabs>
    </Page>
  );
}

export default function BikePage() {
  const params = useParams<{ id: string }>();
  const { sessionId } = useStudy();
  const snapshot = useStudySnapshot();
  const bike = snapshot.bikes.find((b) => b.id === (params.id as BikeId));
  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  if (!bike) {
    return (
      <Page routeId="route-bike-missing">
        <EmptyState title="Bicicleta não encontrada.">
          Não há nenhuma bicicleta com esta placa.{" "}
          <Link href={`/frota${suffix}`} className="text-accent-ink underline underline-offset-2">
            Ver a frota
          </Link>
          .
        </EmptyState>
      </Page>
    );
  }
  return <BikeScreen bike={bike} hrefSuffix={suffix} />;
}
