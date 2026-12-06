"use client";

import Image from "next/image";
import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { PiArrowLeftBold, PiInfo, PiMagnifyingGlass } from "react-icons/pi";
import BikeFlow from "../components/bikeFlow";
import StationFlow from "../components/stationFLow";
import LockStationFlow from "../components/lockStation";
import StudyMap from "../components/study-map/study-map-loader";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";
import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { studyRuntime } from "@/lib/study/study-runtime";

export default function MapaPage() {
  const snapshot = useStudySnapshot();
  const { sessionId, selectedBikeId, setSelectedBikeId } = useStudy();
  const { track } = useTelemetry();
  const [selectedStation, setSelectedStation] = useState<StudyStation | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search).trim().toLowerCase();
  const filteredBikes = useMemo(() => {
    if (!query) return snapshot.bikes;
    return snapshot.bikes.filter((bike) =>
      `${bike.id} ${bike.status} ${bike.communication}`
        .toLowerCase()
        .includes(query),
    );
  }, [query, snapshot.bikes]);
  const selectedBike =
    snapshot.bikes.find((bike) => bike.id === selectedBikeId) ?? null;
  const participantSuffix = sessionId ? `?studySession=${sessionId}` : "";
  const lockStation = snapshot.stations.find(
    (station) => station.id === "station-lock-1",
  );

  const selectBike = (bike: StudyBikeSnapshot) => {
    setSelectedStation(null);
    setSelectedBikeId(bike.id);
    track("map_marker_selected", `map-marker-${bike.id}`, { source: "map" });
  };

  return (
    <main
      className="flex min-h-[calc(100dvh-4rem)] w-full flex-col gap-4 bg-[#17171c] xl:flex-row"
      data-study-id="route-map"
    >
      <section className="min-h-[480px] flex-1 overflow-hidden rounded-2xl bg-[#20242e]">
        <StudyMap
          scenario={studyRuntime.getScenario()}
          bikes={snapshot.bikes}
          selectedBikeId={selectedBikeId}
          selectedStationId={selectedStation?.id ?? null}
          onSelectBike={selectBike}
          onSelectStation={(station) => {
            setSelectedBikeId(null);
            setSelectedStation(station);
            track("semantic_click", `map-marker-${station.id}`, {
              kind: "station",
              source: "map",
            });
          }}
          onClearSelection={() => {
            setSelectedBikeId(null);
            setSelectedStation(null);
          }}
          className="h-full min-h-[520px] rounded-none outline-none"
          onPanCompleted={() => track("map_pan_completed", "study-map")}
          onZoomChanged={(zoom) =>
            track("map_zoom_changed", "study-map", { zoom })
          }
        />
      </section>
      <section className="w-full max-w-[500px] overflow-y-auto rounded-2xl bg-[#17171c] p-6 shadow-xl xl:h-[calc(100dvh)]">
        <div className="flex items-center justify-between">
          <Link
            href={`/dashboard${participantSuffix}`}
            aria-label="Voltar para visão geral"
            data-study-id="nav-overview"
          >
            <PiArrowLeftBold className="text-2xl text-gray-400 transition-colors hover:text-gray-300" />
          </Link>
          <Image
            src="/logoDark.png"
            alt="MoveUFF"
            width={58}
            height={58}
            priority
          />
          <PiInfo className="text-2xl text-gray-400" aria-hidden="true" />
        </div>
        <div className="mt-5 flex flex-col gap-5">
          <div className="rounded-2xl bg-[#2a2734] px-4 py-3 text-sm text-purple-100 outline outline-1 outline-[#4b3c5d]">
            Mapa Google do cenário{" "}
            <span className="text-purple-300">· dados das bicicletas</span>
          </div>
          <label className="flex items-center gap-2 border-b border-[#4b4854] pb-2 text-slate-200">
            <PiMagnifyingGlass className="text-2xl text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter")
                  track("search_used", "search-map", {
                    queryLength: search.trim().length,
                  });
              }}
              data-study-id="search-map"
              className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-gray-500"
              placeholder="Busque por uma bicicleta"
              aria-label="Busque por uma bicicleta"
            />
          </label>
          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-3 text-sm text-white">
              <span>Bicicletas</span>
              <hr className="flex-1 border-[#36343f]" />
            </div>
            {filteredBikes.map((bike) => (
              <BikeFlow
                key={bike.id}
                bikeLog={bike}
                selectedCenter={selectedBike}
                setSelectedCenter={(item) => {
                  if (item && "batteryPercent" in item) selectBike(item);
                }}
                href={`/dashboard/bicicleta/${bike.id}${participantSuffix}`}
              />
            ))}
          </section>
          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-3 text-sm text-white">
              <span>Estações de recarga</span>
              <hr className="flex-1 border-[#36343f]" />
            </div>
            {snapshot.stations
              .filter((station) => station.id === "station-recharge-1")
              .map((station) => (
                <StationFlow
                  key={station.id}
                  station={station}
                  selectedCenter={selectedStation}
                  setSelectedCenter={(item) => {
                    setSelectedBikeId(null);
                    setSelectedStation(item && "docks" in item ? item : null);
                  }}
                />
              ))}
          </section>
          {lockStation ? (
            <LockStationFlow
              lockStation={{
                id: 1,
                name: lockStation.name,
                address: lockStation.address,
                available: lockStation.available,
              }}
            />
          ) : null}
        </div>
      </section>
    </main>
  );
}
