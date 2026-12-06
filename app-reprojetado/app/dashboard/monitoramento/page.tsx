"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { PiBicycleFill, PiMagnifyingGlass, PiWarningFill } from "react-icons/pi";
import BikeFlow from "@/app/components/bikeFlow";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";

export default function MonitoringPage() {
  const snapshot = useStudySnapshot();
  const { sessionId } = useStudy();
  const { track } = useTelemetry();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search).trim().toLowerCase();
  const bikes = useMemo(() => {
    if (!query) return snapshot.bikes;
    return snapshot.bikes.filter((bike) =>
      `${bike.label} ${bike.status} ${bike.communication}`
        .toLowerCase()
        .includes(query),
    );
  }, [query, snapshot.bikes]);
  const attentionCount = snapshot.bikes.filter(
    (bike) => bike.status === "attention" || bike.communication !== "normal",
  ).length;
  const communicatingNormallyCount = snapshot.bikes.filter(
    (bike) => bike.communication === "normal",
  ).length;
  const participantSuffix = sessionId ? `?studySession=${sessionId}` : "";

  return (
    <main className="flex w-full flex-col gap-6" data-study-id="route-monitoring">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-amber-300">
            <PiBicycleFill className="text-xl" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-[0.16em]">
              Cenário simulado
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-white">Monitoramento</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Selecione uma bicicleta para consultar seus detalhes no cenário.
          </p>
        </div>
        <label className="flex items-center gap-2 rounded-lg bg-[#2e2e37] px-3 py-2 outline outline-1 outline-[#3a3944]">
          <PiMagnifyingGlass className="text-xl text-[#aaa7bc]" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                track("search_used", "search-monitoring", {
                  queryLength: search.trim().length,
                });
              }
            }}
            data-study-id="search-monitoring"
            className="w-52 bg-transparent py-1 text-sm text-white outline-none placeholder:text-[#8f8c9e]"
            placeholder="Buscar bicicleta"
            aria-label="Buscar bicicleta no monitoramento"
          />
        </label>
      </header>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Resumo do monitoramento">
        <div className="rounded-xl bg-[#28272f] p-4 outline outline-1 outline-[#353440]">
          <div className="text-xs uppercase tracking-[0.14em] text-slate-500">Bicicletas</div>
          <div className="mt-2 text-3xl font-semibold tabular-nums text-white">
            {snapshot.bikes.length}
          </div>
        </div>
        <div className="rounded-xl bg-[#28272f] p-4 outline outline-1 outline-[#353440]">
          <div className="text-xs uppercase tracking-[0.14em] text-slate-500">Com atenção</div>
          <div className="mt-2 flex items-center gap-2 text-3xl font-semibold tabular-nums text-amber-300">
            <PiWarningFill className="text-2xl" aria-hidden="true" />
            {attentionCount}
          </div>
        </div>
        <div className="rounded-xl bg-[#28272f] p-4 outline outline-1 outline-[#353440]">
          <div className="text-xs uppercase tracking-[0.14em] text-slate-500">Comunicação normal</div>
          <div className="mt-2 text-3xl font-semibold tabular-nums text-emerald-300">
            {communicatingNormallyCount}
          </div>
        </div>
      </section>

      <section className="rounded-xl bg-[#28272f] p-5 outline outline-1 outline-[#353440]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-white">Bicicletas do cenário</h2>
            <p className="mt-1 text-xs text-slate-400">
              {bikes.length === snapshot.bikes.length
                ? "Todas as bicicletas disponíveis para comparação."
                : `${bikes.length} bicicleta${bikes.length === 1 ? "" : "s"} encontrada${bikes.length === 1 ? "" : "s"}.`}
            </p>
          </div>
          <span className="rounded-full bg-[#3a3944] px-2.5 py-1 text-xs font-medium tabular-nums text-[#c4c0d2]">
            {bikes.length}
          </span>
        </div>
        <div className="grid gap-3 xl:grid-cols-2">
          {bikes.map((bike) => (
            <BikeFlow
              key={bike.id}
              bikeLog={bike}
              styled
              href={`/dashboard/bicicleta/${bike.id}${participantSuffix}`}
            />
          ))}
        </div>
        {bikes.length === 0 ? (
          <div className="rounded-lg bg-[#302f38] p-5 text-sm text-slate-300">
            Nenhuma bicicleta corresponde à busca.
          </div>
        ) : null}
      </section>
    </main>
  );
}
