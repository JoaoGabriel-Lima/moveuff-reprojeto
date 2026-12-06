"use client";

import { Marker, OverlayView } from "@react-google-maps/api";
import type { StudyBikeSnapshot } from "@/lib/study/domain";

function iconForBike(bike: StudyBikeSnapshot) {
  const purple =
    bike.id.startsWith("P") ||
    bike.status === "attention" ||
    bike.communication !== "normal";
  return {
    url: purple ? "/bikeMoveUFFPurpleDark.svg" : "/bikeMoveUFFYellow.svg",
    anchor: new google.maps.Point(27.5, 50),
    scaledSize: new google.maps.Size(55, 55),
  };
}

export function BikeMarker({
  bike,
  selected,
  onSelect,
}: Readonly<{
  bike: StudyBikeSnapshot;
  selected: boolean;
  onSelect: (bike: StudyBikeSnapshot) => void;
}>) {
  return (
    <>
      <OverlayView
        position={bike.geoPosition}
        mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
      >
        <span
          data-study-id={`map-marker-${bike.id}`}
          aria-label={`Marcador da bicicleta ${bike.label}`}
          className="pointer-events-none block h-px w-px overflow-hidden opacity-0"
        />
      </OverlayView>
      <Marker
        position={bike.geoPosition}
        icon={iconForBike(bike)}
        onClick={() => onSelect(bike)}
        title={`Bicicleta ${bike.label}`}
        zIndex={selected ? 10 : 1}
      />
    </>
  );
}
