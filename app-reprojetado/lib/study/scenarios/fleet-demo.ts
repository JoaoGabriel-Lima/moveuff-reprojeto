import type { BikeFacts, OperationalEvent, StudyBike, StudyGeoPosition, StudyScenario } from "../domain";
import { FLEET_DEMO_ROUTES } from "./fleet-demo-routes";
import { ROUND_ONE_SCENARIO } from "./round-one-v1";

type LatLng = readonly [number, number];

const toGeo = ([lat, lng]: LatLng): StudyGeoPosition => ({ lat, lng });
const toLocal = ([lat, lng]: LatLng) => ({ x: Math.round(((lng + 43.17) / 0.07) * 1000), y: Math.round(((-22.89 - lat) / 0.02) * 700) });

function routeOf(id: string): { at: LatLng; route: LatLng[] } {
  const route = [...FLEET_DEMO_ROUTES[id]];
  return { at: route[0], route };
}

function shuttleOf(routeId: string, from: number, to: number): { at: LatLng; route: LatLng[] } {
  const leg = FLEET_DEMO_ROUTES[routeId].slice(from, to);
  const route = [...leg, ...leg.slice(0, -1).reverse()];
  return { at: route[0], route };
}

interface BikeInput {
  id: string;
  battery: number;
  at: LatLng;
  route?: LatLng[];
  facts?: BikeFacts;
  status?: StudyBike["status"];
  communication?: StudyBike["communication"];
  lastReading?: string;
  hydrogenPressure?: number;
  faultCode?: StudyBike["faultCode"];
}

function bike(input: BikeInput): StudyBike {
  return {
    id: input.id,
    label: input.id,
    status: input.status ?? "normal",
    batteryPercent: input.battery,
    communication: input.communication ?? "normal",
    lastReadingScenarioTime: input.lastReading ?? "14:09",
    expectedAreaId: "uff-campus",
    initialPosition: toLocal(input.at),
    geoInitialPosition: toGeo(input.at),
    ...(input.route ? { route: input.route.map(toLocal), geoRoute: input.route.map(toGeo) } : {}),
    ...(input.facts ? { facts: input.facts } : {}),
    ...(input.faultCode ? { faultCode: input.faultCode } : {}),
    batteryVoltage: 52 + (input.battery % 7) / 10,
    batteryCurrent: 3,
    hydrogenPressure: input.hydrogenPressure ?? 14.5,
    hydrogenVoltage: 24,
    hydrogenCurrent: 1.2,
    satelliteAvailable: true,
    navigationFailed: false,
    actuators: { lantern: false, motor: false, alarm: false, hydrogenCell: true, hydrogenTank: true, batteryLock: true },
  };
}

const ev = (
  id: string,
  bikeId: string,
  scenarioTime: string,
  kind: OperationalEvent["kind"],
  severity: OperationalEvent["severity"],
  title: string,
  description: string,
): OperationalEvent => ({ id, bikeId, scenarioTime, kind, severity, title, description });

const pwx = ROUND_ONE_SCENARIO.bikes.find((b) => b.id === "PWX2390")!;
const pyt = ROUND_ONE_SCENARIO.bikes.find((b) => b.id === "PYT1238")!;
const yhg = ROUND_ONE_SCENARIO.bikes.find((b) => b.id === "YHG4369")!;

function roundedArea(north: number, south: number, west: number, east: number, radius: number): StudyGeoPosition[] {
  const corners: Array<[number, number, number]> = [
    [north - radius, east - radius, 90],
    [south + radius, east - radius, 0],
    [south + radius, west + radius, 270],
    [north - radius, west + radius, 180],
  ];
  const lngRadius = radius / Math.cos((((north + south) / 2) * Math.PI) / 180);
  const out: StudyGeoPosition[] = [];
  for (const [lat, lng, from] of corners) {
    for (let step = 0; step <= 6; step += 1) {
      const a = ((from - step * 15) * Math.PI) / 180;
      out.push({ lat: lat + radius * Math.sin(a), lng: lng + lngRadius * Math.cos(a) });
    }
  }
  return out;
}

const recharge = (id: string, name: string, address: string, at: LatLng, energy: { generationW: number; expectedW: number }, hydrogen: NonNullable<StudyScenario["stations"][number]["hydrogen"]>) => ({
  id,
  name,
  address,
  capacity: 4,
  available: 4,
  energy,
  hydrogen,
  position: toLocal(at),
  geoPosition: toGeo(at),
  docks: [1, 2, 3, 4].map((dockNumber) => ({ dockNumber, occupied: false, batteryPercent: null, bikeId: null })),
});

const lock = (id: string, name: string, address: string, at: LatLng, capacity: number) => ({
  id,
  name,
  address,
  capacity,
  available: capacity,
  position: toLocal(at),
  geoPosition: toGeo(at),
  docks: [],
});

export const FLEET_DEMO_SCENARIO: StudyScenario = {
  ...ROUND_ONE_SCENARIO,
  version: "fleet-demo",
  map: {
    ...ROUND_ONE_SCENARIO.map,
    expectedAreaLabel: "Centro, Ingá e Icaraí",
    expectedAreaPolygon: roundedArea(-22.8875, -22.9125, -43.1405, -43.1005, 0.0035),
  },
  stations: [
    {
      ...ROUND_ONE_SCENARIO.stations[0],
      name: "Estação de Recarga Praia Vermelha",
      address: "Rua Passo da Pátria, 156, São Domingos",
      available: 4,
      docks: [
        { dockNumber: 1, occupied: true, batteryPercent: 86, bikeId: "PYT1238", charging: true },
        { dockNumber: 2, occupied: false, batteryPercent: null, bikeId: null },
        { dockNumber: 3, occupied: true, batteryPercent: 92, bikeId: "YHG4369", charging: true },
        { dockNumber: 4, occupied: false, batteryPercent: null, bikeId: null },
        { dockNumber: 5, occupied: false, batteryPercent: null, bikeId: null },
        { dockNumber: 6, occupied: false, batteryPercent: null, bikeId: null },
      ],
    },
    recharge(
      "station-recharge-2",
      "Estação de Recarga Gragoatá",
      "Rua Prof. Marcos Waldemar de Freitas Reis, São Domingos",
      [-22.89846, -43.13342],
      { generationW: 380, expectedW: 1200 },
      { tankPercent: 18, pressureBar: 64, refillsLeft: 3, status: "low" },
    ),
    recharge(
      "station-recharge-3",
      "Estação de Recarga Valonguinho",
      "Outeiro de São João Batista, Centro",
      [-22.89766, -43.12543],
      { generationW: 1110, expectedW: 1200 },
      { tankPercent: 64, pressureBar: 224, refillsLeft: 12, status: "ready" },
    ),
    recharge(
      "station-recharge-4",
      "Estação de Recarga Reitoria",
      "Rua Miguel de Frias, 9, Icaraí",
      [-22.90301, -43.11674],
      { generationW: 1180, expectedW: 1200 },
      { tankPercent: 81, pressureBar: 284, refillsLeft: 16, status: "ready" },
    ),
    lock("station-lock-1", "Estação de Travas Centro", "Praça Arariboia", [-22.89396, -43.12406], 15),
    lock("station-lock-2", "Estação de Travas Campo de São Bento", "Av. Roberto Silveira, Icaraí", [-22.90438, -43.10694], 10),
  ],
  bikes: [
    { ...pwx, facts: { noCommSince: "13:56" } },
    pyt,
    yhg,
    bike({ id: "RJO4F81", battery: 71, ...shuttleOf("RJO4F81", 0, 50) }),
    bike({ id: "KXR7B20", battery: 64, ...shuttleOf("RJO4F81", 50, 95) }),
    bike({ id: "LMN2C45", battery: 88, ...shuttleOf("HJK3E90", 0, 45) }),
    bike({ id: "BSE5H67", battery: 77, ...shuttleOf("OPS7M28", 38, 76) }),
    bike({ id: "VNB6D33", battery: 58, ...shuttleOf("NMA2L11", 0, 35) }),
    bike({ id: "ZXC8G54", battery: 74, ...shuttleOf("QTD9A12", 30, 69) }),
    bike({ id: "UYI4K09", battery: 83, ...shuttleOf("HJK3E90", 50, 99), facts: { userReport: "Pneu furado" } }),
    bike({ id: "NMA2L11", battery: 80, ...routeOf("NMA2L11") }),
    bike({ id: "OPS7M28", battery: 67, ...routeOf("OPS7M28") }),
    bike({ id: "WRT1J76", battery: 61, ...routeOf("WRT1J76"), hydrogenPressure: 6, facts: { hydrogenPressureDrop: true }, faultCode: { code: "E-402", description: "Queda de pressão no tanque" } }),
    bike({ id: "HJK3E90", battery: 9, ...routeOf("HJK3E90"), facts: { loanMinutes: 31 } }),
    bike({ id: "QTD9A12", battery: 52, ...routeOf("QTD9A12"), facts: { loanMinutes: 200 } }),
  ],
  events: [
    ...ROUND_ONE_SCENARIO.events,
    ev("qtd-long-use", "QTD9A12", "14:00", "system", "warning", "Uso muito longo", "O uso passou de 3 h sem devolução."),
    ev("hjk-low-battery", "HJK3E90", "14:05", "battery", "warning", "Bateria esgotando em uso", "A bateria chegou a 9% com a bicicleta em uso."),
    ev("wrt-pressure-drop", "WRT1J76", "14:08", "system", "critical", "Queda de pressão no tanque", "A pressão do hidrogênio caiu de 14 bar para 6 bar."),
    ev("uyi-report", "UYI4K09", "14:09", "system", "info", "Relato pelo app", "Um usuário relatou pneu furado, sem indicar risco."),
  ],
};
