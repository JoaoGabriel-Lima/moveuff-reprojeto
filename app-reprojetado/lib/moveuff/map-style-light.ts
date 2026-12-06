import { nightModeMapStyles } from "@/lib/utils";

const declutter: google.maps.MapTypeStyle[] = [
  { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "road.local", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "administrative.neighborhood", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "administrative.land_parcel", elementType: "labels", stylers: [{ visibility: "off" }] },
];

export const lightMapStyles: google.maps.MapTypeStyle[] = declutter;

export const darkMapStyles: google.maps.MapTypeStyle[] = [...(nightModeMapStyles as google.maps.MapTypeStyle[]), ...declutter];
