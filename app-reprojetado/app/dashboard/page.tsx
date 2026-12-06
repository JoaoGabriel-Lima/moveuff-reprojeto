"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { PiMagnifyingGlass } from "react-icons/pi";
import BikeFlow from "../components/bikeFlow";
import DockStationFlow from "../components/dockStation";
import StationFlow from "../components/stationFLow";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";

export default function DashboardPage() {
  const snapshot = useStudySnapshot();
  const { sessionId } = useStudy();
  const { track } = useTelemetry();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const filteredBikes = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    if (!query) return snapshot.bikes;
    return snapshot.bikes.filter(
      (bike) =>
        bike.label.toLowerCase().includes(query) || bike.status.includes(query),
    );
  }, [deferredSearch, snapshot.bikes]);
  const participantSuffix = sessionId ? `?studySession=${sessionId}` : "";

  return (
    <main className="flex w-full flex-col gap-6" data-study-id="route-overview">
      <header className="flex w-full flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col">
          <h1 className="mt-1 text-2xl font-bold text-white">Visão Geral</h1>
          <p className="text-sm text-neutral-400">
            Dados simulados das bicicletas e estações de recarga
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 rounded-lg bg-[#2e2e37] px-3 py-2">
            <PiMagnifyingGlass className="text-xl text-[#7f7f99]" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter")
                  track("search_used", "search-overview", {
                    queryLength: search.trim().length,
                  });
              }}
              data-study-id="search-overview"
              className="my-1 w-44 bg-transparent text-sm text-white outline-none placeholder:text-[#7f7f99]"
              placeholder="Pesquisar bicicleta"
              aria-label="Pesquisar bicicleta"
            />
          </label>
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#434251] font-semibold">
            YL
          </div>
        </div>
      </header>
      <div className="flex w-full flex-col gap-5 xl:flex-row">
        <div className="flex w-full max-w-[500px] flex-col gap-5 xl:max-w-[420px]">
          <section className="flex w-full flex-col gap-4 rounded-xl bg-[#28272f] p-5 outline outline-1 outline-[#31303a]">
            <div>
              <h2 className="font-semibold text-white">Geração</h2>
              <p className="text-xs text-slate-400">
                Contexto da estação de recarga
              </p>
            </div>
            {snapshot.stations
              .filter((station) => station.docks.length > 0)
              .map((station) => (
                <StationFlow
                  key={station.id}
                  styled
                  station={station}
                  selectedCenter={null}
                  showEnergy
                />
              ))}
          </section>
        </div>
        <div className="flex w-full flex-col gap-5">
          <section className="flex w-full flex-col gap-4 rounded-xl bg-[#28272f] p-5 outline outline-1 outline-[#31303a]">
            <div>
              <h2 className="font-semibold text-white">Estações</h2>
              <p className="text-xs text-slate-400">
                Disponibilidade no cenário
              </p>
            </div>
            {snapshot.stations
              .filter((station) => station.docks.length > 0)
              .map((station) => (
                <DockStationFlow key={station.id} station={station} />
              ))}
          </section>
          <section className="flex w-full flex-col gap-4 rounded-xl bg-[#28272f] p-5 outline outline-1 outline-[#31303a]">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-white">Bicicletas</h2>
                <p className="text-xs text-slate-400">
                  Três bicicletas disponíveis para comparação
                </p>
              </div>
              <span className="rounded-full bg-[#3a3944] px-2 py-1 text-xs tabular-nums text-[#aaa7bc]">
                {filteredBikes.length}
              </span>
            </div>
            <div
              className="grid w-full gap-3"
              style={{
                gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              }}
            >
              {filteredBikes.map((bike) => (
                <BikeFlow
                  key={bike.id}
                  bikeLog={bike}
                  styled
                  href={`/dashboard/bicicleta/${bike.id}${participantSuffix}`}
                />
              ))}
            </div>
            {filteredBikes.length === 0 ? (
              <div className="rounded-xl bg-[#363540] p-5 text-sm text-slate-300">
                Nenhuma bicicleta corresponde ao filtro atual.
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}
