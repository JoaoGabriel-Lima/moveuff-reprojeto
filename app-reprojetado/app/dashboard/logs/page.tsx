"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { PiCaretDownBold, PiDatabase } from "react-icons/pi";
import { studyRuntime } from "@/lib/study/study-runtime";
import { useStudy } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";

export default function LogsPage() {
  const { sessionId } = useStudy();
  const { track } = useTelemetry();
  const [bikeFilter, setBikeFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const participantSuffix = sessionId ? `?studySession=${sessionId}` : "";
  const events = studyRuntime.getScenario().events;
  const filteredEvents = useMemo(
    () =>
      events.filter(
        (event) =>
          (bikeFilter === "all" || event.bikeId === bikeFilter) &&
          (severityFilter === "all" || event.severity === severityFilter) &&
          (kindFilter === "all" || event.kind === kindFilter),
      ),
    [bikeFilter, kindFilter, severityFilter, events],
  );

  return (
    <main className="flex w-full flex-col gap-6" data-study-id="route-logs">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
            Evidências do cenário
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            Registros de Eventos
          </h1>
          <p className="text-sm text-neutral-400">
            Leituras fixas para investigação, sem eventos fabricados durante a
            sessão.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <PiDatabase />
          {filteredEvents.length} registros
        </div>
      </header>
      <section className="grid gap-3 rounded-xl bg-[#28272f] p-4 outline outline-1 outline-[#31303a] sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs uppercase tracking-[0.12em] text-slate-500">
          Bicicleta
          <select
            data-study-id="logs-filter-bike"
            value={bikeFilter}
            onChange={(event) => {
              setBikeFilter(event.target.value);
              track("filter_changed", "logs-filter-bike", { filter: "bike" });
            }}
            className="mt-1 rounded-md border border-[#484653] bg-[#302f38] px-3 py-2 text-sm normal-case tracking-normal text-slate-200 outline-none"
          >
            <option value="all">Todas</option>
            <option value="PWX2390">PWX2390</option>
            <option value="PYT1238">PYT1238</option>
            <option value="YHG4369">YHG4369</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs uppercase tracking-[0.12em] text-slate-500">
          Gravidade
          <select
            value={severityFilter}
            onChange={(event) => {
              setSeverityFilter(event.target.value);
              track("filter_changed", "logs-filter-severity", {
                filter: "severity",
              });
            }}
            className="mt-1 rounded-md border border-[#484653] bg-[#302f38] px-3 py-2 text-sm normal-case tracking-normal text-slate-200 outline-none"
          >
            <option value="all">Todas</option>
            <option value="info">Informação</option>
            <option value="warning">Atenção</option>
            <option value="critical">Crítica</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs uppercase tracking-[0.12em] text-slate-500">
          Tipo
          <select
            value={kindFilter}
            onChange={(event) => {
              setKindFilter(event.target.value);
              track("filter_changed", "logs-filter-kind", { filter: "kind" });
            }}
            className="mt-1 rounded-md border border-[#484653] bg-[#302f38] px-3 py-2 text-sm normal-case tracking-normal text-slate-200 outline-none"
          >
            <option value="all">Todos</option>
            <option value="communication">Comunicação</option>
            <option value="system">Sistema</option>
            <option value="movement">Movimento</option>
            <option value="battery">Bateria</option>
          </select>
        </label>
      </section>
      <section className="overflow-hidden rounded-xl bg-[#28272f] outline outline-1 outline-[#31303a]">
        <div className="hidden grid-cols-[110px_120px_130px_1fr_34px] gap-3 border-b border-[#3a3844] px-5 py-3 text-xs uppercase tracking-[0.12em] text-slate-500 md:grid">
          <span>Hora</span>
          <span>Bicicleta</span>
          <span>Tipo</span>
          <span>Evento</span>
          <span />
        </div>
        <div className="divide-y divide-[#373541]">
          {filteredEvents.map((event) => {
            const open = openId === event.id;
            return (
              <div key={event.id} data-study-id={`logs-event-${event.id}`}>
                <button
                  type="button"
                  onClick={() => {
                    setOpenId(open ? null : event.id);
                    if (!open)
                      track("log_event_opened", `logs-event-${event.id}`, {
                        bikeId: event.bikeId,
                        severity: event.severity,
                      });
                  }}
                  className="grid w-full grid-cols-1 gap-2 px-5 py-4 text-left transition-colors hover:bg-[#302f38] md:grid-cols-[110px_120px_130px_1fr_34px] md:items-center md:gap-3"
                >
                  <span className="font-mono text-sm text-slate-400">
                    {event.scenarioTime}
                  </span>
                  <span className="font-semibold text-slate-200">
                    {event.bikeId}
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
                  <span>
                    <span className="block text-slate-200">{event.title}</span>
                    <span className="block text-sm text-slate-400">
                      {event.description}
                    </span>
                  </span>
                  <PiCaretDownBold
                    className={`text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
                  />
                </button>
                {open ? (
                  <div className="bg-[#211f28] px-5 pb-4 pt-4 text-sm text-slate-400">
                    <span
                      data-study-id={
                        event.id === "pwx-communication-loss"
                          ? "logs-event-communication-loss"
                          : undefined
                      }
                    >
                      Evento do cenário local · sem recomendação automática de
                      ação.
                    </span>
                    <Link
                      href={`/dashboard/bicicleta/${event.bikeId}${participantSuffix}`}
                      data-study-id={`logs-bike-${event.bikeId}`}
                      className="ml-3 text-amber-300 underline underline-offset-2"
                    >
                      Abrir detalhes de {event.bikeId}
                    </Link>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {filteredEvents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Nenhum evento corresponde aos filtros atuais.
          </div>
        ) : null}
      </section>
    </main>
  );
}
