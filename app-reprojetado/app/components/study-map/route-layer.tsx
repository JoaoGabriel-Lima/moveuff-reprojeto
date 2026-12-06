"use client";

import { Polyline } from "@react-google-maps/api";
import type { StudyGeoPosition } from "@/lib/study/domain";

export function RouteLayer({ route }: Readonly<{ route: readonly StudyGeoPosition[] }>) {
  if (route.length < 2) return null;
  return (
    <Polyline
      path={route.map((point) => ({ lat: point.lat, lng: point.lng }))}
      options={{
        strokeColor: "#8e5bc7",
        strokeOpacity: 0.9,
        strokeWeight: 4,
        geodesic: true,
        clickable: false,
      }}
    />
  );
}
