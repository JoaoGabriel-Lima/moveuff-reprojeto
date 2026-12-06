"use client";

import {
  GoogleMap,
  PolygonF,
  PolylineF,
  useJsApiLoader,
  type Libraries,
} from "@react-google-maps/api";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { StudyBikeSnapshot, StudyGeoPosition, StudyScenario, StudyStation } from "@/lib/study/domain";
import { CAUSE_LABEL, causeOf, levelOf, type FleetLevel } from "@/lib/moveuff/fleet-state";
import { BIKE_PIN_IMAGE, bikeColorOf, type BikeColor } from "@/lib/moveuff/bike-color";
import { isDocked } from "@/lib/moveuff/loan";
import { darkMapStyles, lightMapStyles } from "@/lib/moveuff/map-style-light";
import { PinOverlay } from "./pin-overlay";
import { useIsDark } from "./use-dark";
import { cx } from "@/utils/cx";
import { CauseIcon } from "./cause-icon";

const SCRIPT_ID = "moveuff-google-maps-script";
const LIBRARIES: Libraries = ["geometry"];

const BADGE_TONE: Record<FleetLevel, string> = {
  ok: "border-state-ok text-state-ok",
  warn: "border-state-warn-fill text-state-warn",
  crit: "border-state-crit text-state-crit",
  info: "border-state-info text-state-info",
  offline: "border-state-offline text-state-offline",
};
const RING_TONE: Record<FleetLevel, string> = {
  ok: "bg-state-ok",
  warn: "bg-state-warn-fill",
  crit: "bg-state-crit",
  info: "bg-state-info",
  offline: "bg-state-offline",
};
const LEVEL_RANK: Record<FleetLevel, number> = { crit: 0, offline: 1, warn: 2, info: 3, ok: 4 };

function toLatLng(p: StudyGeoPosition): google.maps.LatLngLiteral {
  return { lat: p.lat, lng: p.lng };
}

function PlateLabel({ children, selected, highlighted = false }: { children: React.ReactNode; selected: boolean; highlighted?: boolean }) {
  return (
    <span
      className={cx(
        "whitespace-nowrap rounded-md border px-2 py-0.5 text-body-2-medium tabular-nums shadow-dropdown",
        selected
          ? "border-accent-line bg-accent-line text-white"
          : highlighted
            ? "border-accent-line bg-background-primary-default text-accent-ink"
            : "border-border-button-default bg-background-primary-default text-text-primary",
      )}
    >
      {children}
    </span>
  );
}

const BIKE_PIN_SIZE = 56;
const BIKE_PIN_TIP_Y = Math.round(BIKE_PIN_SIZE * (645 / 707));
const STATION_SIZE = 44;
const BIKE_OFFSET = { x: -BIKE_PIN_SIZE / 2, y: -BIKE_PIN_TIP_Y } as const;
const FAR_ZOOM = 16;
const CROWDED_FLEET = 6;
const DOT_SIZE = 16;
const DOT_OFFSET = { x: -DOT_SIZE / 2, y: -DOT_SIZE / 2 } as const;
const DOT_TONE: Record<BikeColor, string> = {
  yellow: "bg-bike-yellow",
  purple: "bg-bike-purple",
};
const STATION_OFFSET = { x: -STATION_SIZE / 2, y: -STATION_SIZE } as const;

function BikePin({ bike, selected, highlighted, onSelect, showPlate, far }: { bike: StudyBikeSnapshot; selected: boolean; highlighted: boolean; onSelect: (b: StudyBikeSnapshot) => void; showPlate: boolean; far: boolean }) {
  const level = levelOf(bike);
  const cause = causeOf(bike);
  const loud = level === "warn" || level === "crit";
  const stale = bike.communication !== "normal";
  const needsAttention = level !== "ok" && level !== "info";
  if (far && !needsAttention && !selected && !highlighted) {
    return (
      <PinOverlay position={bike.geoPosition} offset={DOT_OFFSET} zIndex={8}>
        <button
          type="button"
          data-study-id={`map-marker-${bike.id}`}
          aria-label={`Bicicleta ${bike.label}, ${CAUSE_LABEL[cause].toLowerCase()}`}
          aria-pressed={false}
          onClick={() => onSelect(bike)}
          className={cx(
            "block cursor-pointer rounded-full border-2 border-background-primary-default shadow-dropdown outline-none",
            "transition-transform duration-150 ease-out hover:scale-125 focus-visible:ring-2 focus-visible:ring-border-focus-ring",
            DOT_TONE[bikeColorOf(bike.id)],
          )}
          style={{ width: DOT_SIZE, height: DOT_SIZE }}
        />
      </PinOverlay>
    );
  }
  const plate = (showPlate && (!far || needsAttention)) || selected || highlighted;
  return (
    <PinOverlay position={bike.geoPosition} offset={BIKE_OFFSET} zIndex={selected ? 20 : highlighted ? 15 : 10}>
      <button
        type="button"
        data-study-id={`map-marker-${bike.id}`}
        aria-label={
          stale
            ? `Bicicleta ${bike.label} · ${bike.lastReadingScenarioTime}, ${CAUSE_LABEL[cause].toLowerCase()}, última posição conhecida`
            : `Bicicleta ${bike.label}, ${CAUSE_LABEL[cause].toLowerCase()}`
        }
        aria-pressed={selected}
        onClick={() => onSelect(bike)}
        className="group relative block cursor-pointer outline-none"
        style={{ width: BIKE_PIN_SIZE, height: BIKE_PIN_SIZE }}
      >
        <span
          aria-hidden
          className={cx(
            "pointer-events-none absolute left-1/2 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent-line/70 bg-accent-line/10 transition-opacity duration-150 ease-out",
            highlighted && !selected ? "opacity-100" : "opacity-0",
          )}
          style={{ top: BIKE_PIN_TIP_Y }}
        />
        {loud ? (
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 size-9 -translate-x-1/2 -translate-y-1/2"
            style={{ top: BIKE_PIN_TIP_Y }}
          >
            <span className={cx("moveuff-ring block size-full rounded-full", RING_TONE[level])} />
          </span>
        ) : null}
        <Image
          src={BIKE_PIN_IMAGE[bikeColorOf(bike.id)]}
          alt=""
          width={BIKE_PIN_SIZE}
          height={BIKE_PIN_SIZE}
          unoptimized
          draggable={false}
          className={cx(
            "relative size-full drop-shadow-[0_3px_4px_rgb(0_0_0/0.28)] transition-transform duration-150 ease-out",
            "origin-[50%_91%] group-hover:scale-105 group-focus-visible:scale-105",
            highlighted && "scale-105",
            selected && "scale-110",
            stale && "opacity-[0.92] saturate-[0.2]",
          )}
        />
        <span
          className={cx(
            "absolute -end-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full border-2 bg-background-primary-default shadow-dropdown",
            BADGE_TONE[level],
          )}
        >
          <CauseIcon cause={cause} className="size-3.5" />
        </span>
        <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2">
          {plate ? (
            <PlateLabel selected={selected} highlighted={highlighted}>
              {bike.label}
              {stale ? <span className="font-normal opacity-80"> · {bike.lastReadingScenarioTime}</span> : null}
            </PlateLabel>
          ) : null}
        </span>
      </button>
    </PinOverlay>
  );
}

function StationPin({ station, docked, selected, highlighted, onSelect, showPlate, far }: { station: StudyStation; docked: readonly StudyBikeSnapshot[]; selected: boolean; highlighted: boolean; onSelect: (s: StudyStation) => void; showPlate: boolean; far: boolean }) {
  const recharge = station.docks.length > 0;
  const worst = docked.reduce<FleetLevel>((acc, b) => {
    const level = levelOf(b);
    return LEVEL_RANK[level] < LEVEL_RANK[acc] ? level : acc;
  }, "ok");
  const withIssue = docked.filter((b) => levelOf(b) !== "ok").length;
  const label = [
    station.name,
    docked.length > 0 ? `${docked.length} ${docked.length === 1 ? "bicicleta encaixada" : "bicicletas encaixadas"}` : null,
    withIssue > 0 ? `${withIssue} com ocorrência` : null,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <PinOverlay position={station.geoPosition} offset={STATION_OFFSET} zIndex={selected ? 20 : highlighted ? 15 : 5}>
      <button
        type="button"
        data-study-id={`map-marker-${station.id}`}
        aria-label={label}
        aria-pressed={selected}
        onClick={() => onSelect(station)}
        className="group relative block cursor-pointer outline-none"
        style={{ width: STATION_SIZE, height: STATION_SIZE }}
      >
        <Image
          src={recharge ? "/rechargeableStation.svg" : "/lockStation1.svg"}
          alt=""
          width={STATION_SIZE}
          height={STATION_SIZE}
          unoptimized
          draggable={false}
          className={cx(
            "size-full drop-shadow-[0_3px_4px_rgb(0_0_0/0.25)] transition-transform duration-150 ease-out",
            "origin-bottom group-hover:scale-105 group-focus-visible:scale-105",
            highlighted && "scale-105",
            selected && "scale-110",
          )}
        />
        {docked.length > 0 ? (
          <span
            aria-hidden
            className={cx(
              "absolute -end-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full border-2 bg-background-primary-default px-1 text-caption-1-semibold tabular-nums shadow-dropdown",
              worst === "ok" ? "border-border-button-default text-text-primary" : BADGE_TONE[worst],
            )}
          >
            {docked.length}
          </span>
        ) : null}
        <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2">
          {(showPlate && !far) || selected || highlighted ? (
            <PlateLabel selected={selected} highlighted={highlighted}>
              {station.name.replace("Estação de ", "")}
            </PlateLabel>
          ) : null}
        </span>
      </button>
    </PinOverlay>
  );
}

function MapNotice({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      role="status"
      className={cx("flex items-center justify-center bg-background-tertiary-default p-6 text-center text-body-regular text-text-secondary", className)}
    >
      <div className="max-w-md">{children}</div>
    </div>
  );
}

interface FleetMapProps {
  scenario: StudyScenario;
  bikes: readonly StudyBikeSnapshot[];
  stations: readonly StudyStation[];
  selectedBikeId: string | null;
  selectedStationId: string | null;
  highlightedBikeId?: string | null;
  highlightedStationId?: string | null;
  onSelectBike: (bike: StudyBikeSnapshot) => void;
  onSelectStation: (station: StudyStation) => void;
  onClearSelection: () => void;
  onPanCompleted?: () => void;
  onZoomChanged?: (zoom: number) => void;
  showArea?: boolean;
  showPlates?: boolean;
  showStations?: boolean;
  className?: string;
}

function LoadedFleetMap({ apiKey, ...props }: FleetMapProps & { apiKey: string }) {
  const { scenario, bikes, stations, selectedBikeId, selectedStationId, highlightedBikeId = null, highlightedStationId = null, onSelectBike, onSelectStation, onClearSelection, onPanCompleted, onZoomChanged, showArea = false, showPlates = true, showStations = true, className } = props;
  const { isLoaded, loadError } = useJsApiLoader({ id: SCRIPT_ID, googleMapsApiKey: apiKey, libraries: LIBRARIES });
  const mapRef = useRef<google.maps.Map | null>(null);
  const lastZoom = useRef<number | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const far = zoom !== null && zoom < FAR_ZOOM && bikes.length > CROWDED_FLEET;
  const focusedKey = useRef<string | null>(null);
  const pinClickedAt = useRef(0);
  const selectBike = (bike: StudyBikeSnapshot) => {
    pinClickedAt.current = performance.now();
    onSelectBike(bike);
  };
  const selectStation = (station: StudyStation) => {
    pinClickedAt.current = performance.now();
    onSelectStation(station);
  };

  const selectedBike = bikes.find((b) => b.id === selectedBikeId) ?? null;
  const dockedIds = new Set(showStations ? bikes.filter((b) => isDocked(b, stations)).map((b) => b.id) : []);
  const freeBikes = bikes.filter((b) => !dockedIds.has(b.id));
  const dockedHere = (station: StudyStation) =>
    bikes.filter((b) => dockedIds.has(b.id) && station.docks.some((d) => d.occupied && d.bikeId === b.id));
  const selectedStation = stations.find((s) => s.id === selectedStationId) ?? null;
  const selectionKey = selectedBike ? `bike:${selectedBike.id}` : selectedStation ? `station:${selectedStation.id}` : null;

  const dark = useIsDark();
  const options = useMemo<google.maps.MapOptions>(
    () => ({
      styles: dark ? darkMapStyles : lightMapStyles,
      disableDefaultUI: true,
      zoomControl: true,
      gestureHandling: "greedy",
      clickableIcons: false,
      tilt: 0,
    }),
    [dark],
  );
  const initialCenter = useMemo(() => toLatLng(scenario.map.googleCenter), [scenario]);
  const areaPath = useMemo(() => scenario.map.expectedAreaPolygon.map(toLatLng), [scenario]);
  const routePath = useMemo(() => (selectedBike?.geoRouteHistory ?? []).map(toLatLng), [selectedBike]);

  useEffect(() => {
    if (!selectionKey) {
      focusedKey.current = null;
      return;
    }
    if (focusedKey.current === selectionKey) return;
    const target = selectedBike?.geoPosition ?? selectedStation?.geoPosition;
    if (target) mapRef.current?.panTo(toLatLng(target));
    focusedKey.current = selectionKey;
  }, [selectionKey, selectedBike, selectedStation]);

  if (!isLoaded) {
    return (
      <MapNotice className={className}>
        {loadError ? "Não foi possível carregar o Google Maps." : "Carregando o mapa…"}
      </MapNotice>
    );
  }

  return (
    <div className={cx("overflow-hidden", className)}>
      <GoogleMap
        mapContainerStyle={{ width: "100%", height: "100%" }}
        center={initialCenter}
        zoom={scenario.map.googleZoom}
        options={options}
        onLoad={(map) => {
          mapRef.current = map;
          const bounds = new google.maps.LatLngBounds();
          for (const b of bikes) bounds.extend(toLatLng(b.geoPosition));
          for (const st of stations) bounds.extend(toLatLng(st.geoPosition));
          map.fitBounds(bounds, 72);
          google.maps.event.addListenerOnce(map, "idle", () => {
            if ((map.getZoom() ?? 0) > 17) map.setZoom(17);
            lastZoom.current = map.getZoom() ?? null;
            setZoom(lastZoom.current);
          });
        }}
        onUnmount={() => {
          mapRef.current = null;
        }}
        onClick={() => {
          if (performance.now() - pinClickedAt.current < 400) return;
          if (selectionKey) onClearSelection();
        }}
        onDragEnd={() => onPanCompleted?.()}
        onZoomChanged={() => {
          const z = mapRef.current?.getZoom();
          if (z == null || z === lastZoom.current) return;
          lastZoom.current = z;
          setZoom(z);
          onZoomChanged?.(z);
        }}
      >
        {showArea ? (
        <PolygonF
          paths={areaPath}
          options={{
            fillColor: "#955DCE",
            fillOpacity: 0.07,
            strokeColor: "#7C3FBF",
            strokeOpacity: 0.55,
            strokeWeight: 1.5,
            clickable: false,
            zIndex: 0,
          }}
        />
        ) : null}
        {selectedBike && routePath.length > 1 ? (
          <PolylineF
            path={routePath}
            options={{ strokeColor: "#7C3FBF", strokeOpacity: 0.8, strokeWeight: 3, clickable: false, zIndex: 1 }}
          />
        ) : null}
        {(showStations ? stations : []).map((station) => {
          const docked = dockedHere(station);
          const holds = (id: string | null) => id !== null && docked.some((b) => b.id === id);
          return (
            <StationPin
              key={station.id}
              station={station}
              docked={docked}
              selected={selectedStationId === station.id || holds(selectedBikeId)}
              highlighted={highlightedStationId === station.id || holds(highlightedBikeId)}
              onSelect={selectStation}
              showPlate={showPlates}
              far={far}
            />
          );
        })}
        {freeBikes.map((bike) => (
          <BikePin key={bike.id} bike={bike} selected={selectedBikeId === bike.id} highlighted={highlightedBikeId === bike.id} onSelect={selectBike} showPlate={showPlates} far={far} />
        ))}
      </GoogleMap>
    </div>
  );
}

export function FleetMap(props: FleetMapProps) {
  const apiKey =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || process.env.NEXT_PUBLIC_GOOGLE_MAP_API?.trim() || "";
  if (!apiKey) {
    return (
      <MapNotice className={props.className}>
        <strong className="block text-text-primary">Mapa indisponível</strong>
        Defina <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> no ambiente para exibir o mapa.
      </MapNotice>
    );
  }
  return <LoadedFleetMap apiKey={apiKey} {...props} />;
}
