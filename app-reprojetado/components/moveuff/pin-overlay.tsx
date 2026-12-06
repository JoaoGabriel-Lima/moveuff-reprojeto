"use client";

import { useGoogleMap } from "@react-google-maps/api";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { StudyGeoPosition } from "@/lib/study/domain";

export function PinOverlay({
  position,
  offset,
  zIndex = 1,
  children,
}: {
  position: StudyGeoPosition;
  offset: { x: number; y: number };
  zIndex?: number;
  children: ReactNode;
}) {
  const map = useGoogleMap();
  const container = useMemo(() => document.createElement("div"), []);
  const overlayRef = useRef<google.maps.OverlayView | null>(null);
  const positionRef = useRef(position);
  const offsetRef = useRef(offset);
  positionRef.current = position;
  offsetRef.current = offset;

  useEffect(() => {
    if (!map) return;
    const overlay = new google.maps.OverlayView();
    overlay.onAdd = () => {
      container.style.position = "absolute";
      overlay.getPanes()?.overlayMouseTarget.appendChild(container);
    };
    overlay.draw = () => {
      const point = overlay.getProjection()?.fromLatLngToDivPixel(new google.maps.LatLng(positionRef.current.lat, positionRef.current.lng));
      if (!point) return;
      container.style.left = `${point.x + offsetRef.current.x}px`;
      container.style.top = `${point.y + offsetRef.current.y}px`;
    };
    overlay.onRemove = () => container.remove();
    overlay.setMap(map);
    overlayRef.current = overlay;
    return () => {
      overlay.setMap(null);
      overlayRef.current = null;
    };
  }, [map, container]);

  useEffect(() => {
    overlayRef.current?.draw();
  }, [position.lat, position.lng, offset.x, offset.y]);

  useEffect(() => {
    container.style.zIndex = String(zIndex);
  }, [container, zIndex]);

  return createPortal(children, container);
}
