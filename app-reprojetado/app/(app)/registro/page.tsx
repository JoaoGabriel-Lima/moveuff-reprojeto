"use client";

import {
  ArrowRightIcon,
  CalendarIcon,
  ChevronDownIcon,
} from "@/components/foundations/icons";
import Link from "next/link";
import { CalendarDate } from "@internationalized/date";
import { useMemo, useRef, useState } from "react";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { Button } from "@/components/base/buttons/button";
import { SearchField } from "@/components/moveuff/search-field";
import { matchesSearch } from "@/lib/moveuff/search";
import { useOperations } from "@/components/moveuff/operations-provider";
import { EmptyState, Page, PageHeader } from "@/components/moveuff/page-header";
import { StateIcon } from "@/components/moveuff/state-icons";
import type { FleetLevel } from "@/lib/moveuff/fleet-state";
import { LEVEL_LABEL } from "@/lib/moveuff/fleet-state";
import {
  SCENARIO_UTC_OFFSET_MIN,
  scenarioClock,
  scenarioDateYear,
} from "@/lib/moveuff/format";
import {
  DateRangePopover,
  type DayRange,
} from "@/components/moveuff/date-range-popover";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";
import { cx } from "@/utils/cx";

interface Row {
  id: string;
  time: string;
  date: string;
  day: CalendarDate;
  bikeId: string;
  level: FleetLevel;
  title: string;
  description: string;
  operator: boolean;
  author?: string;
}

const TINT: Record<FleetLevel, string> = {
  ok: "bg-state-ok-soft text-state-ok",
  warn: "bg-state-warn-soft text-state-warn",
  crit: "bg-state-crit-soft text-state-crit",
  info: "bg-state-info-soft text-state-info",
  offline: "bg-state-offline-soft text-state-offline",
};
const SEVERITY_LEVEL = {
  info: "info",
  warning: "warn",
  critical: "crit",
} as const;
const ALL = "__all__";

function calendarDayOf(iso: string): CalendarDate {
  const d = new Date(Date.parse(iso) + SCENARIO_UTC_OFFSET_MIN * 60_000);
  return new CalendarDate(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
  );
}
const pad2 = (n: number) => String(n).padStart(2, "0");
const shortDay = (d: CalendarDate) => `${pad2(d.day)}/${pad2(d.month)}/${d.year}`;
const dayLabel = (r: DayRange) =>
  r.start.compare(r.end) === 0
    ? shortDay(r.start)
    : `${shortDay(r.start)} – ${shortDay(r.end)}`;
const PAGE = 40;
type Origin = "all" | "system" | "operator";

export default function RegistroPage() {
  const snapshot = useStudySnapshot();
  const { runtime, sessionId } = useStudy();
  const { state } = useOperations();
  const { track } = useTelemetry();
  const [bike, setBike] = useState<string>(ALL);
  const [severity, setSeverity] = useState<"all" | FleetLevel>("all");
  const [origin, setOrigin] = useState<Origin>("all");
  const [days, setDays] = useState<DayRange | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendarTrigger = useRef<HTMLButtonElement>(null);
  const today = calendarDayOf(snapshot.scenarioTime);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const suffix = sessionId ? `?studySession=${sessionId}` : "";

  const rows = useMemo<Row[]>(() => {
    const fromScenario: Row[] = runtime.getScenario().events.map((e) => ({
      id: e.id,
      time: e.scenarioTime,
      date: scenarioDateYear(snapshot.scenarioTime),
      day: calendarDayOf(snapshot.scenarioTime),
      bikeId: e.bikeId,
      level: SEVERITY_LEVEL[e.severity],
      title: e.title,
      description: e.description,
      operator: false,
    }));
    const fromOperator: Row[] = state.log.map((l) => ({
      id: l.id,
      time: scenarioClock(l.atIso),
      date: scenarioDateYear(l.atIso),
      day: calendarDayOf(l.atIso),
      bikeId: l.bikeId,
      level: "ok",
      title: l.title,
      description: l.description,
      operator: true,
      author: l.author,
    }));
    return [...fromOperator.reverse(), ...fromScenario]
      .map((row, index) => ({ row, index }))
      .sort((a, b) => b.row.time.localeCompare(a.row.time) || a.index - b.index)
      .map(({ row }) => row);
  }, [runtime, state.log, snapshot.scenarioTime]);

  const inBike = rows.filter(
    (r) =>
      (bike === ALL || r.bikeId === bike) &&
      (!days ||
        (r.day.compare(days.start) >= 0 && r.day.compare(days.end) <= 0)) &&
      (origin === "all" || (origin === "operator") === r.operator) &&
      matchesSearch(query, [
        r.title,
        r.description,
        r.bikeId,
        r.author,
        LEVEL_LABEL[r.level],
      ]),
  );
  const matching = inBike.filter(
    (r) => severity === "all" || r.level === severity,
  );
  const visible = matching.slice(0, limit);
  const filtered =
    days !== null ||
    bike !== ALL ||
    origin !== "all" ||
    severity !== "all" ||
    query.trim() !== "";
  const resetLimit = () => setLimit(PAGE);
  const countOf = (level: FleetLevel) =>
    inBike.filter((r) => r.level === level).length;

  const groups = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const row of visible) {
      const hour = `${row.date} · ${row.time.slice(0, 2)}h`;
      map.set(hour, [...(map.get(hour) ?? []), row]);
    }
    return [...map.entries()];
  }, [visible]);

  return (
    <Page routeId="route-logs">
      <PageHeader
        title="Registro"
        description="O que aconteceu com as bicicletas e o que a operação fez, do mais recente para o mais antigo."
      />

      <div className="flex flex-wrap items-center gap-2">
        <SearchField
          value={query}
          onChange={(value) => {
            setQuery(value);
            resetLimit();
          }}
          aria-label="Buscar no registro"
          placeholder="Placa, evento ou operador"
          studyId="logs-search"
        />
        <Button
          ref={calendarTrigger}
          variant="secondary"
          leadingIcon={CalendarIcon}
          aria-expanded={calendarOpen}
          aria-label={
            days
              ? `Escolher os dias. Mostrando ${dayLabel(days)}`
              : "Escolher os dias. Mostrando qualquer dia"
          }
          onClick={() => setCalendarOpen((o) => !o)}
          data-study-id="logs-filter-days"
          className="max-md:w-full max-md:justify-start"
        >
          <span className="tabular-nums">
            {days ? dayLabel(days) : "Qualquer dia"}
          </span>
        </Button>
        <DateRangePopover
          aria-label="Dias do registro"
          triggerRef={calendarTrigger}
          isOpen={calendarOpen}
          onOpenChange={setCalendarOpen}
          value={days ?? { start: today, end: today }}
          minValue={today.subtract({ days: 90 })}
          maxValue={today}
          onApply={(range) => {
            setDays(range);
            resetLimit();
            track("filter_changed", "logs-filter-days", {
              days: range.end.compare(range.start) + 1,
            });
          }}
        />
        <Select
          aria-label="Bicicleta"
          selectedKey={bike}
          className="w-52 max-md:w-[calc(50%-4px)]"
          onSelectionChange={(key) => {
            setBike(String(key));
            resetLimit();
            track("filter_changed", "logs-filter-bike", { filter: "bike" });
          }}
          data-study-id="logs-filter-bike"
        >
          <SelectItem id={ALL}>Todas as bicicletas</SelectItem>
          {snapshot.bikes.map((b) => (
            <SelectItem key={b.id} id={b.id}>
              {b.label}
            </SelectItem>
          ))}
        </Select>
        <Select
          aria-label="Origem"
          selectedKey={origin}
          className="w-44 max-md:w-[calc(50%-4px)]"
          onSelectionChange={(key) => {
            setOrigin(key as Origin);
            resetLimit();
            track("filter_changed", "logs-filter-origin", {
              filter: String(key),
            });
          }}
          data-study-id="logs-filter-origin"
        >
          <SelectItem id="all">Sistema e operação</SelectItem>
          <SelectItem id="system">Só do sistema</SelectItem>
          <SelectItem id="operator">Só da operação</SelectItem>
        </Select>
        <SegmentedControl
          aria-label="Filtrar por nível"
          selectedKeys={[severity]}
          onSelectionChange={(keys) => {
            const next =
              ([...keys][0] as "all" | FleetLevel | undefined) ?? "all";
            setSeverity(next);
            resetLimit();
            track("filter_changed", "logs-filter-severity", { filter: next });
          }}
        >
          <SegmentedControlItem id="all">
            Todos ({inBike.length})
          </SegmentedControlItem>
          <SegmentedControlItem id="crit">
            Crítico ({countOf("crit")})
          </SegmentedControlItem>
          <SegmentedControlItem id="warn">
            Atenção ({countOf("warn")})
          </SegmentedControlItem>
          <SegmentedControlItem id="info">
            Informativo ({countOf("info")})
          </SegmentedControlItem>
        </SegmentedControl>
        {filtered ? (
          <Button
            variant="ghost"
            onClick={() => {
              setBike(ALL);
              setDays(null);
              setOrigin("all");
              setSeverity("all");
              setQuery("");
              resetLimit();
            }}
          >
            Limpar
          </Button>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={
            query.trim()
              ? `Nenhum registro com “${query.trim()}”.`
              : "Nenhum registro com estes filtros."
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map(([hour, items]) => (
            <section
              key={hour}
              className="flex flex-col gap-2"
              aria-label={`Registros das ${hour}`}
            >
              <h2 className="px-1 text-caption-1-semibold text-text-tertiary">
                {hour}
              </h2>
              <ol className="flex flex-col gap-0.5 rounded-3xl border border-border-button-default bg-background-primary-default p-2">
                {items.map((row) => {
                  const expanded = open === row.id;
                  return (
                    <li
                      key={row.id}
                      className={cx(
                        "rounded-2xl transition-colors duration-200 ease-out",
                        expanded && "bg-background-secondary-default",
                      )}
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        data-study-id={`logs-event-${row.id}`}
                        onClick={() => {
                          setOpen(expanded ? null : row.id);
                          if (!expanded) {
                            track("log_event_opened", `logs-event-${row.id}`, {
                              bikeId: row.bikeId,
                            });
                            if (row.id === "pwx-communication-loss")
                              track(
                                "semantic_click",
                                "logs-event-communication-loss",
                                { bikeId: row.bikeId },
                              );
                          }
                        }}
                        className={cx(
                          "flex w-full cursor-pointer items-center gap-4 rounded-2xl px-4 py-2 text-start outline-none max-md:gap-3 max-md:px-2",
                          "transition-[background-color,transform] duration-150 ease-out active:scale-[0.995]",
                          !expanded && "hover:bg-row-hover",
                          "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                        )}
                      >
                        <span
                          className={cx(
                            "flex size-8 shrink-0 items-center justify-center rounded-full",
                            TINT[row.level],
                          )}
                        >
                          <StateIcon level={row.level} className="size-4" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="text-body-medium text-text-primary">
                            {row.title}
                          </span>
                          <span className="text-body-2-regular text-text-secondary">
                            <span className="tabular-nums">{row.bikeId}</span>
                            {row.operator
                              ? ` · ${row.author ?? "Operação"}`
                              : ` · ${LEVEL_LABEL[row.level]}`}
                          </span>
                        </span>
                        <span className="shrink-0 text-body-2-regular tabular-nums text-text-secondary">
                          <span className="max-md:hidden">{row.date} </span>
                          {row.time}
                        </span>
                        <ChevronDownIcon
                          aria-hidden
                          className={cx(
                            "size-5 shrink-0 text-foreground-icon-tertiary transition-transform duration-200 ease-out",
                            expanded && "rotate-180",
                          )}
                        />
                      </button>
                      <div
                        className="moveuff-expand"
                        data-open={expanded}
                        aria-hidden={!expanded}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pb-4 ps-14 max-md:px-2 max-md:ps-[3.25rem]">
                            <p className="min-w-0 max-w-prose flex-1 text-pretty text-body-regular text-text-secondary">
                              {row.description}
                            </p>
                            <Link
                              href={`/bicicleta/${row.bikeId}${suffix}`}
                              tabIndex={expanded ? 0 : -1}
                              data-study-id={`logs-bike-${row.bikeId}`}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-body-2-medium text-accent-ink outline-none transition-colors duration-150 hover:bg-background-tertiary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                            >
                              Abrir {row.bikeId}
                              <ArrowRightIcon className="size-4" aria-hidden />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
          <div
            className="flex flex-col items-center gap-2"
            data-study-id="logs-more"
          >
            <span className="text-body-2-regular tabular-nums text-text-secondary">
              Mostrando {visible.length} de {matching.length}{" "}
              {matching.length === 1 ? "registro" : "registros"}
            </span>
            {matching.length > visible.length ? (
              <Button
                variant="secondary"
                size="small"
                onClick={() => setLimit((l) => l + PAGE)}
              >
                Mostrar mais {Math.min(PAGE, matching.length - visible.length)}
              </Button>
            ) : null}
          </div>
        </div>
      )}
    </Page>
  );
}
