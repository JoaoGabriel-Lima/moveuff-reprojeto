"use client";

import { useState } from "react";
import { CountStrip } from "@/components/moveuff/count-strip";
import { EnergyCard } from "@/components/moveuff/energy-card";
import { FleetMap } from "@/components/moveuff/fleet-map-loader";
import { OperationPanel } from "@/components/moveuff/operation-panel";
import { usePreferences } from "@/components/moveuff/preferences-provider";
import {
  countFleet,
  matchesFilter,
  type FleetFilter,
} from "@/lib/moveuff/fleet-state";
import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";

export default function OperacaoPage() {
  const snapshot = useStudySnapshot();
  const { sessionId, selectedBikeId, setSelectedBikeId, runtime } =
    useStudy();
  const { prefs } = usePreferences();
  const { track } = useTelemetry();
  const [selectedStationId, setSelectedStationId] = useState<string | null>(
    null,
  );
  const [filter, setFilter] = useState<FleetFilter>("all");
  const [hoveredBikeId, setHoveredBikeId] = useState<string | null>(null);
  const [hoveredStationId, setHoveredStationId] = useState<string | null>(null);
  const hrefSuffix = sessionId ? `?studySession=${sessionId}` : "";

  const counts = countFleet(snapshot.bikes, snapshot.stations);
  const mapBikes = snapshot.bikes.filter((b) =>
    matchesFilter(filter, b, snapshot.stations),
  );
  const selectedBike =
    snapshot.bikes.find((b) => b.id === selectedBikeId) ?? null;
  const selectedStation =
    snapshot.stations.find((s) => s.id === selectedStationId) ?? null;

  const revealPanelOnMobile = () => {
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    requestAnimationFrame(() =>
      document
        .querySelector('[data-study-id="operation-panel"]')
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const selectBike = (bike: StudyBikeSnapshot) => {
    setSelectedStationId(null);
    setSelectedBikeId(bike.id);
    revealPanelOnMobile();
    track("map_marker_selected", `map-marker-${bike.id}`, { source: "map" });
  };
  const openBikeFromPanel = (bike: StudyBikeSnapshot) => {
    setHoveredBikeId(null);
    setSelectedStationId(null);
    setSelectedBikeId(bike.id);
    track("semantic_click", `panel-bike-${bike.id}`, { source: "panel" });
  };
  const selectStation = (station: StudyStation) => {
    setHoveredStationId(null);
    setSelectedBikeId(null);
    setSelectedStationId(station.id);
    revealPanelOnMobile();
    track("semantic_click", `map-marker-${station.id}`, {
      kind: "station",
      source: "map",
    });
  };
  const clearSelection = () => {
    setSelectedBikeId(null);
    setSelectedStationId(null);
  };

  const subtitle = `${snapshot.bikes.length} bicicletas · ${snapshot.stations.length} estações`;

  return (
    <main
      className="flex min-h-0 flex-1 flex-col gap-4 px-2 pb-1 pt-4 max-md:block max-md:space-y-4 max-md:overflow-x-hidden max-md:overflow-y-auto max-md:px-0 max-md:pt-2"
      data-study-id="route-operation"
    >
      <header className="flex min-h-12 items-center justify-between gap-4 px-1 max-md:flex-col max-md:items-stretch max-md:gap-2">
        <div className="flex min-w-0 flex-col">
          <h1 className="text-title-2-medium text-text-primary">Operação</h1>
          <span className="text-body-2-regular text-text-tertiary">
            {subtitle}
          </span>
        </div>
        <EnergyCard
          stations={snapshot.stations}
          scenarioIso={snapshot.scenarioTime}
          hrefSuffix={hrefSuffix}
          className="min-w-100 max-w-full shrink-0 max-md:min-w-0"
        />
      </header>
      <CountStrip
        counts={counts}
        filter={filter}
        onFilterChange={(next) => {
          setFilter(next);
          track("filter_changed", "count-strip", { filter: next });
        }}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-4 xl:flex-row">
        <OperationPanel
          bikes={snapshot.bikes}
          stations={snapshot.stations}
          scenarioIso={snapshot.scenarioTime}
          filter={filter}
          selectedBike={selectedBike}
          selectedStation={selectedStation}
          hrefSuffix={hrefSuffix}
          onSelectBike={openBikeFromPanel}
          onSelectStation={selectStation}
          onBack={clearSelection}
          onHoverBike={setHoveredBikeId}
          onHoverStation={setHoveredStationId}
        />
        <div className="min-h-[26.25rem] flex-1 overflow-hidden rounded-3xl border border-border-button-default max-md:order-first max-md:h-72 max-md:min-h-0 max-md:flex-none">
          <FleetMap
            scenario={runtime.getScenario()}
            bikes={mapBikes}
            stations={snapshot.stations}
            selectedBikeId={selectedBikeId}
            selectedStationId={selectedStationId}
            highlightedBikeId={hoveredBikeId}
            highlightedStationId={hoveredStationId}
            showArea={prefs.showArea}
            showPlates={prefs.showPlates}
            showStations={prefs.showStations}
            onSelectBike={selectBike}
            onSelectStation={selectStation}
            onClearSelection={clearSelection}
            onPanCompleted={() => track("map_pan_completed", "fleet-map")}
            onZoomChanged={(zoom) =>
              track("map_zoom_changed", "fleet-map", { zoom })
            }
            className="h-full w-full"
          />
        </div>
      </div>
    </main>
  );
}
