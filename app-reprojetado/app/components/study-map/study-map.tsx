"use client";

import {
  BicyclingLayer,
  GoogleMap,
  InfoWindow,
  type Libraries,
  Marker,
  OverlayView,
  Polygon,
  useJsApiLoader,
} from "@react-google-maps/api";
import Image from "next/image";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { nightModeMapStyles } from "@/lib/utils";
import type {
  StudyBikeSnapshot,
  StudyGeoPosition,
  StudyScenario,
  StudyStation,
} from "@/lib/study/domain";
import { RouteLayer } from "./route-layer";
import { BikeMarker } from "./bike-marker";

const GOOGLE_MAPS_SCRIPT_ID = "moveuff-google-maps-script";
const GOOGLE_MAPS_LIBRARIES: Libraries = ["geometry"];

const mapContainerStyle = {
  width: "100%",
  height: "100%",
  minHeight: "320px",
  borderRadius: "0.75rem",
};

const mapOptions: google.maps.MapOptions = {
  zoomControl: true,
  styles: nightModeMapStyles,
  tilt: 0,
  gestureHandling: "auto",
  mapTypeId: "roadmap",
  fullscreenControl: false,
  streetViewControl: false,
  mapTypeControl: false,
  clickableIcons: false,
  disableDefaultUI: true,
};

function toLatLng(position: StudyGeoPosition): google.maps.LatLngLiteral {
  return { lat: position.lat, lng: position.lng };
}

function MapConfigurationNotice({
  className,
}: Readonly<{ className: string }>) {
  return (
    <div
      className={`flex items-center justify-center bg-[#242f3e] p-6 text-center text-sm text-slate-300 ${className}`}
      role="status"
      data-study-id="map-google-config-missing"
    >
      <div className="max-w-md space-y-2">
        <strong className="block text-slate-100">
          Mapa Google indisponível
        </strong>
        <span className="block">
          Configure <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> (ou o nome
          legado
          <code> NEXT_PUBLIC_GOOGLE_MAP_API</code>) no ambiente do
          entrevistador.
        </span>
      </div>
    </div>
  );
}

function BikeInfoWindow({
  bike,
  onClose,
}: Readonly<{
  bike: StudyBikeSnapshot;
  onClose: () => void;
}>) {
  const purple =
    bike.id.startsWith("P") ||
    bike.status === "attention" ||
    bike.communication !== "normal";
  return (
    <InfoWindow
      position={toLatLng(bike.geoPosition)}
      onCloseClick={onClose}
      options={{ headerDisabled: true }}
    >
      <div className="flex min-w-[220px] items-center gap-3 bg-[#17181C] p-4 text-slate-100">
        <Image
          src={purple ? "/bikeMoveUFFPurpleDark.png" : "/bikeMoveUFFYellow.png"}
          alt="Bicicleta"
          width={44}
          height={44}
          className="h-11 w-11 object-contain"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <strong className="truncate text-[15px]">
              Bicicleta {bike.label}
            </strong>
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] text-white ${purple ? "bg-purple-600" : "bg-yellow-500"}`}
            >
              {purple ? "Roxa" : "Amarela"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Bateria:{" "}
            <span className="font-semibold text-emerald-300">
              {bike.batteryPercent}%
            </span>
            <span className="mx-1">•</span>
            {bike.communication === "normal"
              ? "Comunicação normal"
              : "Comunicação degradada"}
          </div>
        </div>
      </div>
    </InfoWindow>
  );
}

function StationInfoWindow({
  station,
  onClose,
}: Readonly<{
  station: StudyStation;
  onClose: () => void;
}>) {
  return (
    <InfoWindow
      position={toLatLng(station.geoPosition)}
      onCloseClick={onClose}
      options={{ headerDisabled: true }}
    >
      <div className="min-w-[240px] space-y-3 bg-[#17181C] p-4 text-slate-100">
        <div>
          <strong className="block text-[15px]">{station.name}</strong>
          <span className="text-xs text-slate-400">
            {station.address} · {station.available} vagas disponíveis
          </span>
        </div>
        {station.docks.length > 0 ? (
          <div className="flex flex-wrap gap-2 rounded-lg bg-neutral-800 p-3">
            {station.docks.map((dock) => (
              <div
                key={dock.dockNumber}
                className="flex flex-col items-center gap-1"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#7c54af] bg-[#624b7d] text-xs font-semibold text-white">
                  {String(dock.dockNumber).padStart(2, "0")}
                </span>
                <span className="rounded-sm bg-neutral-600 px-1 py-0.5 text-[10px] font-semibold text-white">
                  {dock.occupied && dock.batteryPercent !== null
                    ? `${dock.batteryPercent}%`
                    : "N/A"}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </InfoWindow>
  );
}

function MapSemanticAnchor({
  id,
  label,
  position,
}: Readonly<{
  id: string;
  label: string;
  position: StudyGeoPosition;
}>) {
  return (
    <OverlayView
      position={toLatLng(position)}
      mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
    >
      <span
        data-study-id={id}
        aria-label={label}
        className="pointer-events-none block h-px w-px overflow-hidden opacity-0"
      />
    </OverlayView>
  );
}

function LoadedStudyMap({
  apiKey,
  scenario,
  bikes,
  selectedBikeId,
  selectedStationId,
  onSelectBike,
  onSelectStation,
  onClearSelection,
  className,
  onPanCompleted,
  onZoomChanged,
  showRoute,
  showStations,
  showExpectedAreaLabel,
  zoom,
}: Readonly<{
  apiKey: string;
  scenario: StudyScenario;
  bikes: readonly StudyBikeSnapshot[];
  selectedBikeId?: string | null;
  selectedStationId?: string | null;
  onSelectBike?: (bike: StudyBikeSnapshot) => void;
  onSelectStation?: (station: StudyStation) => void;
  onClearSelection?: () => void;
  className: string;
  onPanCompleted?: () => void;
  onZoomChanged?: (zoom: number) => void;
  showRoute: boolean;
  showStations: boolean;
  showExpectedAreaLabel: boolean;
  zoom: number;
}>) {
  const { isLoaded, loadError } = useJsApiLoader({
    id: GOOGLE_MAPS_SCRIPT_ID,
    googleMapsApiKey: apiKey,
    libraries: GOOGLE_MAPS_LIBRARIES,
  });
  const mapRef = useRef<google.maps.Map | null>(null);
  const lastZoomRef = useRef<number | null>(null);
  const lastFocusedSelectionRef = useRef<string | null>(null);
  const [lastCenter, setLastCenter] = useState<google.maps.LatLngLiteral>(
    toLatLng(scenario.map.googleCenter),
  );

  const selectedBike = bikes.find((bike) => bike.id === selectedBikeId) ?? null;
  const selectedStation =
    scenario.stations.find((station) => station.id === selectedStationId) ??
    null;
  const selectionKey = selectedBikeId
    ? `bike:${selectedBikeId}`
    : selectedStationId
      ? `station:${selectedStationId}`
      : null;
  const route = useMemo(
    () => (selectedBike?.geoRouteHistory ?? []).map((point) => toLatLng(point)),
    [selectedBike],
  );

  useEffect(() => {
    if (!selectionKey) {
      lastFocusedSelectionRef.current = null;
      return;
    }
    if (lastFocusedSelectionRef.current === selectionKey) return;

    const selectedPosition =
      selectedBike?.geoPosition ?? selectedStation?.geoPosition;
    if (!selectedPosition) return;

    const nextCenter = toLatLng(selectedPosition);
    setLastCenter(nextCenter);
    mapRef.current?.panTo(nextCenter);
    lastFocusedSelectionRef.current = selectionKey;
  }, [selectedBike, selectedStation, selectionKey]);

  if (!isLoaded) {
    return (
      <div
        className={`flex items-center justify-center bg-[#242f3e] text-sm text-slate-300 ${className}`}
      >
        {loadError
          ? "Não foi possível carregar o Google Maps."
          : "Carregando mapa do MoveUFF…"}
      </div>
    );
  }

  const clearSelection = () => {
    const selectedPosition =
      selectedBike?.geoPosition ?? selectedStation?.geoPosition;
    if (selectedPosition) setLastCenter(toLatLng(selectedPosition));
    onClearSelection?.();
  };

  return (
    <div className={`study-google-map overflow-hidden ${className}`}>
      <GoogleMap
        mapContainerStyle={mapContainerStyle}
        center={lastCenter}
        zoom={zoom}
        options={mapOptions}
        onLoad={(map) => {
          mapRef.current = map;
          lastZoomRef.current = map.getZoom() ?? zoom;
        }}
        onUnmount={() => {
          mapRef.current = null;
        }}
        onClick={() => {
          if (selectedBike || selectedStation) clearSelection();
        }}
        onDragEnd={() => onPanCompleted?.()}
        onZoomChanged={() => {
          const zoom = mapRef.current?.getZoom();
          if (
            zoom === undefined ||
            zoom === null ||
            zoom === lastZoomRef.current
          )
            return;
          lastZoomRef.current = zoom;
          onZoomChanged?.(zoom);
        }}
      >
        <BicyclingLayer />
        {bikes.map((bike) => (
          <BikeMarker
            key={bike.id}
            bike={bike}
            selected={selectedBikeId === bike.id}
            onSelect={(nextBike) => {
              setLastCenter(toLatLng(nextBike.geoPosition));
              onSelectBike?.(nextBike);
            }}
          />
        ))}
        {showStations
          ? scenario.stations.map((station) => (
              <Fragment key={station.id}>
                <MapSemanticAnchor
                  id={`map-marker-${station.id}`}
                  label={`Marcador da ${station.name}`}
                  position={station.geoPosition}
                />
                <Marker
                  position={toLatLng(station.geoPosition)}
                  title={station.name}
                  onClick={() => {
                    setLastCenter(toLatLng(station.geoPosition));
                    onSelectStation?.(station);
                  }}
                  icon={
                    station.id === "station-lock-1"
                      ? {
                          url: "/lockStation1.svg",
                          anchor: new google.maps.Point(27.5, 50),
                          scaledSize: new google.maps.Size(68, 68),
                        }
                      : {
                          url: "/rechargeableStation.svg",
                          anchor: new google.maps.Point(34, 68),
                          scaledSize: new google.maps.Size(68, 68),
                        }
                  }
                />
              </Fragment>
            ))
          : null}
        {showRoute && selectedBike && route.length > 1 ? (
          <RouteLayer route={route} />
        ) : null}
        {selectedBike ? (
          <BikeInfoWindow bike={selectedBike} onClose={clearSelection} />
        ) : null}
        {selectedStation ? (
          <StationInfoWindow
            station={selectedStation}
            onClose={clearSelection}
          />
        ) : null}
      </GoogleMap>
    </div>
  );
}

export default function StudyMap({
  scenario,
  bikes,
  selectedBikeId,
  selectedStationId,
  onSelectBike,
  onSelectStation,
  onClearSelection,
  className = "h-[520px]",
  onPanCompleted,
  onZoomChanged,
  showRoute = false,
  showStations = true,
  showExpectedAreaLabel = true,
  zoom,
}: Readonly<{
  scenario: StudyScenario;
  bikes: readonly StudyBikeSnapshot[];
  selectedBikeId?: string | null;
  selectedStationId?: string | null;
  onSelectBike?: (bike: StudyBikeSnapshot) => void;
  onSelectStation?: (station: StudyStation) => void;
  onClearSelection?: () => void;
  className?: string;
  onPanCompleted?: () => void;
  onZoomChanged?: (zoom: number) => void;
  showRoute?: boolean;
  showStations?: boolean;
  showExpectedAreaLabel?: boolean;
  zoom?: number;
}>) {
  const apiKey =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAP_API?.trim() ||
    "";

  if (!apiKey) return <MapConfigurationNotice className={className} />;

  return (
    <LoadedStudyMap
      apiKey={apiKey}
      scenario={scenario}
      bikes={bikes}
      selectedBikeId={selectedBikeId}
      selectedStationId={selectedStationId}
      onSelectBike={onSelectBike}
      onSelectStation={onSelectStation}
      onClearSelection={onClearSelection}
      className={className}
      onPanCompleted={onPanCompleted}
      onZoomChanged={onZoomChanged}
      showRoute={showRoute}
      showStations={showStations}
      showExpectedAreaLabel={showExpectedAreaLabel}
      zoom={zoom ?? scenario.map.googleZoom}
    />
  );
}
