"use client";

import { GoogleMap, PolylineF, useJsApiLoader, type Libraries } from "@react-google-maps/api";
import { useEffect, useMemo, useRef } from "react";
import { darkMapStyles, lightMapStyles } from "@/lib/moveuff/map-style-light";
import type { StudyGeoPosition } from "@/lib/study/domain";
import { PinOverlay } from "./pin-overlay";
import { useIsDark } from "./use-dark";

const SCRIPT_ID = "moveuff-google-maps-script";
const LIBRARIES: Libraries = ["geometry"];
const ROUTE_COLOR = "#7C3FBF";

export interface TrajectoryMapProps {
  path: readonly StudyGeoPosition[];
  index: number;
  live: boolean;
  fitKey: string;
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex h-full min-h-[320px] items-center justify-center bg-background-tertiary-default p-6 text-center text-body-regular text-text-secondary">
      {children}
    </div>
  );
}

function Endpoint({ label }: { label: string }) {
  return (
    <span className="flex size-6 items-center justify-center rounded-full border-2 border-accent-line bg-background-primary-default text-caption-1-semibold text-accent-ink shadow-xs" aria-hidden>
      {label}
    </span>
  );
}

function LoadedMap({ apiKey, path, index, live, fitKey }: TrajectoryMapProps & { apiKey: string }) {
  const { isLoaded, loadError } = useJsApiLoader({ id: SCRIPT_ID, googleMapsApiKey: apiKey, libraries: LIBRARIES });
  const dark = useIsDark();
  const latLngs = useMemo(() => path.map((p) => ({ lat: p.lat, lng: p.lng })), [path]);
  const done = useMemo(() => latLngs.slice(0, index + 1), [latLngs, index]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const moved = useRef(false);
  const pathRef = useRef(latLngs);
  useEffect(() => {
    pathRef.current = latLngs;
  }, [latLngs]);

  useEffect(() => {
    moved.current = false;
    const el = wrapRef.current;
    if (!el || !isLoaded) return;
    let timer: number | undefined;
    const fit = () => {
      const map = mapRef.current;
      const points = pathRef.current;
      if (!map || moved.current || points.length === 0) return;
      const bounds = new google.maps.LatLngBounds();
      for (const point of points) bounds.extend(point);
      map.fitBounds(bounds, 56);
      google.maps.event.addListenerOnce(map, "idle", () => {
        if ((map.getZoom() ?? 0) > 17) map.setZoom(17);
      });
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(fit, 150);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    schedule();
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [isLoaded, fitKey]);
  const tip = latLngs[latLngs.length - 1];
  useEffect(() => {
    const map = mapRef.current;
    if (!live || !isLoaded || !map || moved.current || !tip) return;
    const bounds = map.getBounds();
    if (!bounds || bounds.contains(tip)) return;
    const next = new google.maps.LatLngBounds();
    for (const point of pathRef.current) next.extend(point);
    map.fitBounds(next, 56);
  }, [live, isLoaded, tip?.lat, tip?.lng]);
  const options = useMemo<google.maps.MapOptions>(
    () => ({ center: latLngs[0], zoom: 16, styles: dark ? darkMapStyles : lightMapStyles, disableDefaultUI: true, zoomControl: true, gestureHandling: "cooperative", clickableIcons: false, tilt: 0 }),
    [dark],
  );

  if (!isLoaded) return <Notice>{loadError ? "Não foi possível carregar o Google Maps." : "Carregando o mapa…"}</Notice>;
  if (latLngs.length === 0) return <Notice>Sem posições registradas.</Notice>;

  const current = latLngs[Math.min(index, latLngs.length - 1)];
  const last = latLngs[latLngs.length - 1];
  const sameSpot = Math.abs(last.lat - latLngs[0].lat) < 1e-5 && Math.abs(last.lng - latLngs[0].lng) < 1e-5;
  return (
    <div ref={wrapRef} className="h-full w-full">
      <GoogleMap
        mapContainerStyle={{ width: "100%", height: "100%" }}
        options={options}
        onLoad={(map) => {
          mapRef.current = map;
          map.addListener("dragstart", () => {
            moved.current = true;
          });
        }}
      >
        {live ? null : <PolylineF path={latLngs} options={{ strokeColor: ROUTE_COLOR, strokeOpacity: 0.28, strokeWeight: 5, clickable: false, zIndex: 1 }} />}
        <PolylineF path={done} options={{ strokeColor: ROUTE_COLOR, strokeOpacity: 0.95, strokeWeight: 5, clickable: false, zIndex: 2 }} />
        <PinOverlay position={latLngs[0]} offset={sameSpot ? { x: -38, y: -12 } : { x: -12, y: -12 }} zIndex={5}>
          <Endpoint label="A" />
        </PinOverlay>
        {live ? null : (
          <PinOverlay position={last} offset={sameSpot ? { x: 14, y: -12 } : { x: -12, y: -12 }} zIndex={5}>
            <Endpoint label="B" />
          </PinOverlay>
        )}
        <PinOverlay position={current} offset={{ x: -10, y: -10 }} zIndex={4}>
          <span className="relative block size-5" aria-hidden>
            {live ? <span className="absolute -inset-1.5 rounded-full bg-accent-line/20" /> : null}
            <span className="absolute inset-0 rounded-full bg-accent-line ring-[3px] ring-background-primary-default shadow-dropdown" />
          </span>
        </PinOverlay>
      </GoogleMap>
    </div>
  );
}

export default function TrajectoryMap(props: TrajectoryMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || process.env.NEXT_PUBLIC_GOOGLE_MAP_API?.trim() || "";
  if (!apiKey) return <Notice>Mapa indisponível: falta a chave do Google Maps no ambiente.</Notice>;
  return <LoadedMap apiKey={apiKey} {...props} />;
}
