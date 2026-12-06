export type BikeColor = "yellow" | "purple";

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return h >>> 0;
}

export function bikeColorOf(bikeId: string): BikeColor {
  return hash(`cor:${bikeId}`) % 2 === 0 ? "yellow" : "purple";
}

export const BIKE_ILLUSTRATION: Record<BikeColor, string> = {
  yellow: "/bikeMoveUFFYellow.png",
  purple: "/bikeMoveUFFPurpleDark.png",
};

export const BIKE_PIN_IMAGE: Record<BikeColor, string> = {
  yellow: "/bikeMoveUFFYellow.svg",
  purple: "/bikeMoveUFFPurpleDark.svg",
};
