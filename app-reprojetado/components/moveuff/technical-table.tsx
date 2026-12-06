"use client";

import { CopyButton } from "./copy-button";
import type { RemoteEffects } from "@/lib/moveuff/operations";
import type { StudyBikeSnapshot } from "@/lib/study/domain";

const num = (value: number | undefined, unit: string) =>
  value === undefined
    ? "Não informado"
    : `${value.toLocaleString("pt-BR")} ${unit}`;
const onOff = (value: boolean | undefined) =>
  value === undefined ? "Não informado" : value ? "Ligado" : "Desligado";

interface Row {
  label: string;
  value: string;
  copy?: string;
}

function rows(bike: StudyBikeSnapshot, effects: RemoteEffects): Row[] {
  const { lat, lng } = bike.geoPosition;
  return [
    { label: "Latitude", value: lat.toFixed(6), copy: lat.toFixed(6) },
    { label: "Longitude", value: lng.toFixed(6), copy: lng.toFixed(6) },
    { label: "Tensão da bateria", value: num(bike.batteryVoltage, "V") },
    { label: "Corrente da bateria", value: num(bike.batteryCurrent, "A") },
    {
      label: "Pressão do hidrogênio",
      value: num(bike.hydrogenPressure, "bar"),
    },
    { label: "Tensão da célula", value: num(bike.hydrogenVoltage, "V") },
    { label: "Corrente da célula", value: num(bike.hydrogenCurrent, "A") },
    {
      label: "Satélite",
      value:
        bike.satelliteAvailable === undefined
          ? "Não informado"
          : bike.satelliteAvailable
            ? "Disponível"
            : "Indisponível",
    },
    {
      label: "Navegação",
      value:
        bike.navigationFailed === undefined
          ? "Não informado"
          : bike.navigationFailed
            ? "Falha"
            : "Normal",
    },
    { label: "Lanterna", value: onOff(bike.actuators?.lantern) },
    {
      label: "Motor",
      value: effects.assistOff ? "Desligado" : onOff(bike.actuators?.motor),
    },
    {
      label: "Alarme",
      value: effects.alarm ? "Ligado" : onOff(bike.actuators?.alarm),
    },
    {
      label: "Célula de hidrogênio",
      value: onOff(bike.actuators?.hydrogenCell),
    },
    {
      label: "Tanque de hidrogênio",
      value: onOff(bike.actuators?.hydrogenTank),
    },
    {
      label: "Trava da bateria",
      value: effects.locked ? "Fechada" : onOff(bike.actuators?.batteryLock),
    },
  ];
}

export function TechnicalTable({
  bike,
  effects,
}: {
  bike: StudyBikeSnapshot;
  effects: RemoteEffects;
}) {
  return (
    <dl className="flex flex-col" data-study-id="technical-table">
      {rows(bike, effects).map((row) => (
        <div
          key={row.label}
          className="flex items-center justify-between gap-4 border-b border-separator-border py-2 last:border-b-0 max-sm:flex-col max-sm:items-start max-sm:gap-0.5"
        >
          <dt className="text-body-regular text-text-secondary">{row.label}</dt>
          <dd className="flex items-center gap-1 text-end text-body-medium tabular-nums text-text-primary max-sm:text-start">
            {row.value}
            {row.copy !== undefined ? (
              <CopyButton value={row.copy} label={row.label.toLowerCase()} />
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
