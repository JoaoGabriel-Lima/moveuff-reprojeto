"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Activity,
  BatteryCharging,
  Bike,
  CircuitBoard,
  Droplets,
  MapPin,
  Power,
  RadioTower,
  ShieldAlert,
  Zap,
} from "lucide-react";
import BikeMapCard from "@/app/components/BikeDetail/BikeMapCard";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";
import { studyRuntime } from "@/lib/study/study-runtime";
import type { BikeId } from "@/lib/study/domain";

function isBikeId(value: string): value is BikeId {
  return value === "PWX2390" || value === "PYT1238" || value === "YHG4369";
}

function MetricTile({
  label,
  value,
  detail,
  icon: Icon,
  tone = "default",
}: Readonly<{
  label: string;
  value: string;
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "green" | "amber" | "cyan";
}>) {
  const tones = {
    default: "text-slate-200 bg-[#313039]",
    green: "text-emerald-200 bg-emerald-950/40",
    amber: "text-amber-200 bg-amber-950/40",
    cyan: "text-cyan-200 bg-cyan-950/40",
  };
  return (
    <div className="rounded-lg h-full bg-[#28272f] p-4 outline outline-1 outline-[#353440]">
      <div className="mb-5 flex items-center justify-between">
        <span className="text-xs uppercase tracking-[0.16em] text-slate-500">
          {label}
        </span>
        <span className={`rounded-md p-2 ${tones[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="text-xl font-semibold tabular-nums text-white">
        {value}
      </div>
      <div className="mt-1 text-sm text-slate-400">{detail}</div>
    </div>
  );
}

export default function BikeDetailPage() {
  const params = useParams<{ id: string }>();
  const { sessionId, snapshot } = useStudy();
  const { track } = useTelemetry();
  const [intentNotice, setIntentNotice] = useState(false);
  const id = params.id;
  const bike = isBikeId(id)
    ? (snapshot.bikes.find((item) => item.id === id) ?? null)
    : null;
  const bikeId = bike?.id;
  const events = isBikeId(id) ? studyRuntime.getBikeEvents(id) : [];
  const expectedAreaLabel = studyRuntime.getScenario().map.expectedAreaLabel;

  useEffect(() => {
    if (!bikeId) return;
    track("bike_opened", `bike-card-${bikeId}`, { source: "detail" });
    track("semantic_click", "detail-battery", { interaction: "displayed" });
    track("semantic_click", "detail-communication", {
      interaction: "displayed",
    });
  }, [bikeId, track]);

  if (!bike) {
    return (
      <main className="flex w-full flex-col gap-6">
        <div className="rounded-lg bg-red-950/30 p-8 text-red-100 outline outline-1 outline-red-900/60">
          Não foi possível encontrar a bicicleta {id} no cenário.
        </div>
      </main>
    );
  }

  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  const attention = bike.status === "attention";
  const connectedLabel =
    bike.communication === "normal"
      ? "Comunicação normal"
      : "Comunicação degradada";
  const metricItems = [
    {
      label: "Bateria",
      value: `${bike.batteryPercent}%`,
      detail: `${bike.batteryVoltage ?? "---"} V / ${bike.batteryCurrent ?? "---"} A`,
      icon: BatteryCharging,
      tone: attention ? ("amber" as const) : ("green" as const),
    },
    {
      label: "Comunicação",
      value: connectedLabel,
      detail: `Última leitura ${bike.lastReadingScenarioTime}`,
      icon: RadioTower,
      tone: attention ? ("amber" as const) : ("green" as const),
    },
    {
      label: "GPS",
      value: bike.satelliteAvailable ? "Fixado" : "Sem satélite",
      detail: `x ${bike.position.x.toFixed(0)} · y ${bike.position.y.toFixed(0)}`,
      icon: MapPin,
      tone: "default" as const,
    },
    {
      label: "Hidrogênio",
      value: `${bike.hydrogenPressure ?? "---"} bar`,
      detail: `${bike.hydrogenVoltage ?? "---"} V / ${bike.hydrogenCurrent ?? "---"} A`,
      icon: Droplets,
      tone: "cyan" as const,
    },
  ];
  const actuatorItems = [
    ["Lanterna", bike.actuators?.lantern],
    ["Motor", bike.actuators?.motor],
    ["Alarme", bike.actuators?.alarm],
    ["Célula H2", bike.actuators?.hydrogenCell],
    ["Tanque H2", bike.actuators?.hydrogenTank],
    ["Trava da bateria", bike.actuators?.batteryLock],
  ] as const;

  return (
    <main
      className="flex w-full flex-col gap-6 text-slate-100"
      data-study-id={`route-bike-${bike.id}`}
    >
      <header className="overflow-hidden rounded-lg bg-[#26252d] outline outline-1 outline-[#363542]">
        <div className="grid gap-6 p-6 lg:grid-cols-[1fr_320px]">
          <div className="flex min-w-0 flex-col justify-between gap-8">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-[#34333d]">
                <Bike className="h-7 w-7 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-semibold tracking-tight">
                  {bike.label}
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  Detalhes da bicicleta no cenário
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                [
                  "Status",
                  attention ? "Atenção" : "Normal",
                  attention ? "text-amber-300" : "text-emerald-300",
                ],
                ["Área de operação", expectedAreaLabel, "text-slate-200"],
                [
                  "Última leitura",
                  bike.lastReadingScenarioTime,
                  "text-slate-200",
                ],
                ["Responsável", "Não informado", "text-slate-200"],
              ].map(([label, value, className]) => (
                <div key={label} className="rounded-lg bg-[#302f38] p-3">
                  <div className="text-xs uppercase tracking-[0.14em] text-slate-500">
                    {label}
                  </div>
                  <div className={`${className} truncate`}>{value}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="relative flex min-h-[220px] items-end justify-center rounded-lg bg-[#1f1f26] p-5 outline outline-1 outline-[#34333d]">
            <span
              className={`absolute right-5 top-5 rounded-full bg-[#2c2b34] px-3 py-1 text-xs font-semibold ${attention ? "text-amber-300" : "text-emerald-300"}`}
            >
              {attention ? "Requer atenção" : "Normal"}
            </span>
            <Image
              src={
                attention
                  ? "/bikeMoveUFFPurpleDark.png"
                  : "/bikeMoveUFFYellow.png"
              }
              alt="Bicicleta MoveUFF"
              width={240}
              height={170}
              className="h-auto w-full max-w-[260px] object-contain"
              priority
            />
          </div>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {metricItems.map((item) => (
          <div
            className="h-full"
            key={item.label}
            data-study-id={
              item.label === "Bateria"
                ? "detail-battery"
                : item.label === "Comunicação"
                  ? "detail-communication"
                  : undefined
            }
          >
            <MetricTile {...item} />
          </div>
        ))}
      </section>

      <section className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
        <div className="rounded-lg bg-[#28272f] p-5 outline outline-1 outline-[#353440]">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Sinais observados</h2>
              <p className="text-sm text-slate-400">
                Informações descritivas do cenário.
              </p>
            </div>
            <CircuitBoard className="h-5 w-5 text-slate-400" />
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-3 rounded-lg bg-[#302f38] p-4">
              <Zap className="h-4 w-4 text-amber-300" />
              <span>
                {attention
                  ? "Bateria abaixo do nível de referência"
                  : "Bateria em nível saudável"}
              </span>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-[#302f38] p-4">
              <RadioTower className="h-4 w-4 text-amber-300" />
              <span>{connectedLabel}</span>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-[#302f38] p-4">
              <Activity className="h-4 w-4 text-slate-300" />
              <span>Sem recomendação automática de ação</span>
            </div>
          </div>
        </div>
        <div className="rounded-lg bg-[#28272f] p-5 outline outline-1 outline-[#353440]">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Atuadores</h2>
              <p className="text-sm text-slate-400">
                Estado observado no último registro.
              </p>
            </div>
            <Power className="h-5 w-5 text-slate-400" />
          </div>
          <div className="grid gap-2">
            {actuatorItems.map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between rounded-lg bg-[#302f38] px-4 py-3 text-sm"
              >
                <span className="text-slate-300">{label}</span>
                <span className={value ? "text-emerald-300" : "text-slate-400"}>
                  {value ? "ligado" : "desligado"}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-2 2xl:col-span-1">
          <BikeMapCard
            bike={bike}
            items={[
              {
                label: "Posição",
                value: `${bike.position.x.toFixed(0)}, ${bike.position.y.toFixed(0)}`,
              },
              {
                label: "Área de operação",
                value: expectedAreaLabel,
                tone: attention ? "warning" : "good",
              },
              {
                label: "Leitura",
                value: bike.lastReadingScenarioTime,
                tone: attention ? "warning" : "default",
              },
            ]}
          />
        </div>
      </section>

      <section
        className="rounded-lg bg-[#28272f] p-5 outline outline-1 outline-[#353440]"
        data-study-id="detail-records"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Registros do cenário</h2>
            <p className="text-sm text-slate-400">
              Eventos definidos para esta bicicleta.
            </p>
          </div>
          <Activity className="h-5 w-5 text-slate-400" />
        </div>
        <div className="grid gap-2">
          {events.map((event) => (
            <div
              key={event.id}
              className="grid gap-3 rounded-lg bg-[#302f38] px-4 py-3 text-sm items-center md:grid-cols-[90px_120px_1fr]"
            >
              <span className="font-mono text-slate-400">
                {event.scenarioTime}
              </span>
              <span
                className={
                  event.severity === "warning"
                    ? "text-amber-300"
                    : "text-slate-300"
                }
              >
                {event.kind}
              </span>
              <div>
                <div className="text-slate-200">{event.title}</div>
                <div className="text-slate-400">{event.description}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap  items-center max-lg:flex-col justify-between gap-3 rounded-lg bg-[#28272f] p-4 outline outline-1 outline-[#353440]">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <ShieldAlert className="h-5 w-5 text-amber-300" />
          Nenhuma ação operacional será executada nesta versão.
        </div>
        <div className="flex items-center gap-2">
          <span
            aria-live="polite"
            className={`text-xs text-amber-200 ${intentNotice ? "block" : "hidden"}`}
          >
            Intenção registrada para observação.
          </span>
          <Link
            href={`/dashboard${suffix}`}
            className="rounded-md bg-[#34333d] px-4 py-2 text-sm text-slate-200 transition-colors hover:bg-[#41404c]"
            data-study-id="nav-overview"
          >
            Voltar
          </Link>
          <button
            type="button"
            aria-disabled="true"
            data-study-id="action-maintenance-attempt"
            onClick={() => {
              setIntentNotice(true);
              track("action_attempted", "action-maintenance-attempt", {
                action: "maintenance",
              });
            }}
            className="rounded-md bg-amber-500/20 px-4 py-2 text-sm font-semibold text-amber-200 outline outline-1 outline-amber-400/40"
          >
            Registrar intenção de manutenção
          </button>
        </div>
      </div>
    </main>
  );
}
