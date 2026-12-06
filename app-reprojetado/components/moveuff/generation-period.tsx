"use client";

import { CalendarDate } from "@internationalized/date";
import { useMemo, useRef, useState } from "react";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/foundations/icons";
import { Button } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import {
  DAY,
  HISTORY_RANGES,
  MINUTE,
  dayIndexOf,
  historyNow,
  historyStart,
  rangeLabel,
  shiftWindow,
  tabOf,
  windowOfDays,
  type HistoryRange,
  type HistoryTab,
} from "@/lib/moveuff/energy-history";
import { scenarioMinutesOfDay } from "@/lib/moveuff/format";
import { useTelemetry } from "@/providers/telemetry-provider";
import { DateRangePopover, type DayRange } from "./date-range-popover";

const RANGE_ORDER: HistoryRange[] = ["6h", "24h", "7d", "30d"];
const LIVE_NAME: Record<HistoryTab, string> = {
  "6h": "nas últimas 6 h",
  "24h": "nas últimas 24 h",
  "7d": "nos últimos 7 dias",
  "30d": "nos últimos 30 dias",
  custom: "no período",
};

export type GenerationWindow = { live: true; spanMs: number } | { live: false; startMs: number; endMs: number };

const DEFAULT_WINDOW: GenerationWindow = { live: true, spanMs: HISTORY_RANGES["6h"].minutes * MINUTE };

export function windowFromQuery(params: URLSearchParams | null): GenerationWindow {
  const span = Number(params?.get("janela"));
  if (Number.isFinite(span) && span >= 30) return { live: true, spanMs: span * MINUTE };
  const startMs = Number(params?.get("de"));
  const endMs = Number(params?.get("ate"));
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && startMs > 0 && endMs > startMs) return { live: false, startMs, endMs };
  return DEFAULT_WINDOW;
}

export function windowQuery(period: GenerationPeriod): string {
  return period.live ? `janela=${Math.round((period.endMs - period.startMs) / MINUTE)}` : `de=${period.startMs}&ate=${period.endMs}`;
}

function toCalendarDate(day: number): CalendarDate {
  const d = new Date(day * DAY);
  return new CalendarDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}
function fromCalendarDate(date: CalendarDate): number {
  return Math.floor(Date.UTC(date.year, date.month - 1, date.day) / DAY);
}

export interface GenerationPeriod {
  nowMs: number;
  startMs: number;
  endMs: number;
  live: boolean;
  tab: HistoryTab;
  periodName: string;
  label: string;
  canGoBack: boolean;
  floor: number;
  apply: (next: { startMs: number; endMs: number }, source: string) => void;
  changeTab: (next: HistoryRange) => void;
}

export function useGenerationPeriod(scenarioIso: string, studyId: string, initial: GenerationWindow = DEFAULT_WINDOW): GenerationPeriod {
  const { track } = useTelemetry();
  const [win, setWin] = useState<GenerationWindow>(initial);
  const [realNow] = useState(() => Date.now());
  const minuteIso = scenarioIso.slice(0, 16);
  const nowMs = useMemo(() => historyNow(scenarioMinutesOfDay(minuteIso + ":00.000Z") ?? 12 * 60, realNow), [minuteIso, realNow]);
  const floor = historyStart(nowMs);
  const startMs = win.live ? Math.max(floor, nowMs - win.spanMs) : Math.max(floor, win.startMs);
  const endMs = win.live ? nowMs : Math.min(win.endMs, nowMs);
  const tab = tabOf(startMs, endMs);

  const apply = (next: { startMs: number; endMs: number }, source: string) => {
    const live = next.endMs >= nowMs;
    setWin(live ? { live: true, spanMs: next.endMs - next.startMs } : { live: false, ...next });
    track("filter_changed", studyId, { source, live, tab: tabOf(next.startMs, next.endMs), days: Math.round((next.endMs - next.startMs) / DAY) });
  };
  const changeTab = (next: HistoryRange) => {
    const span = HISTORY_RANGES[next].minutes * MINUTE;
    const end = Math.max(endMs, floor + span);
    apply({ startMs: end - span, endMs: end }, `tab-${next}`);
  };

  return {
    nowMs,
    startMs,
    endMs,
    live: win.live,
    tab,
    periodName: win.live ? LIVE_NAME[tab] : "no período",
    label: rangeLabel(startMs, endMs),
    canGoBack: startMs > floor,
    floor,
    apply,
    changeTab,
  };
}

export function GenerationPeriodBar({ period, studyId }: { period: GenerationPeriod; studyId: string }) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendarTrigger = useRef<HTMLButtonElement>(null);
  const { nowMs, startMs, endMs, tab, live, label, canGoBack, floor, apply, changeTab } = period;
  const calendarValue: DayRange = { start: toCalendarDate(dayIndexOf(startMs)), end: toCalendarDate(dayIndexOf(endMs - 1)) };

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <SegmentedControl
        aria-label="Período do gráfico"
        selectedKeys={[tab]}
        onSelectionChange={(keys) => {
          const next = [...keys][0] as HistoryTab | undefined;
          if (next && next !== "custom") changeTab(next);
        }}
      >
        {RANGE_ORDER.map((key) => (
          <SegmentedControlItem key={key} id={key}>
            {HISTORY_RANGES[key].label}
          </SegmentedControlItem>
        ))}
        {tab === "custom" ? <SegmentedControlItem id="custom">Personalizado</SegmentedControlItem> : null}
      </SegmentedControl>

      <div className="flex items-center gap-1">
        <Button
          variant="secondary"
          size="small"
          iconOnly
          leadingIcon={ChevronLeftIcon}
          aria-label="Período anterior"
          disabled={!canGoBack}
          onClick={() => apply(shiftWindow(startMs, endMs, nowMs, -1), "previous")}
        />
        <Button
          ref={calendarTrigger}
          variant="secondary"
          size="small"
          leadingIcon={CalendarIcon}
          aria-label={`Escolher os dias. Período mostrado: ${label}`}
          aria-expanded={calendarOpen}
          onClick={() => setCalendarOpen((open) => !open)}
          data-study-id={`${studyId}-calendar`}
        >
          <span className="tabular-nums">{label}</span>
        </Button>
        <Button
          variant="secondary"
          size="small"
          iconOnly
          leadingIcon={ChevronRightIcon}
          aria-label="Período seguinte"
          disabled={live}
          onClick={() => apply(shiftWindow(startMs, endMs, nowMs, 1), "next")}
        />
        {live ? null : (
          <Button variant="ghost" size="small" onClick={() => apply({ startMs: nowMs - (endMs - startMs), endMs: nowMs }, "now")}>
            Voltar para agora
          </Button>
        )}
        <DateRangePopover
          aria-label="Dias do período"
          triggerRef={calendarTrigger}
          isOpen={calendarOpen}
          onOpenChange={setCalendarOpen}
          value={calendarValue}
          minValue={toCalendarDate(dayIndexOf(floor))}
          maxValue={toCalendarDate(dayIndexOf(nowMs))}
          onApply={(range) => apply(windowOfDays(fromCalendarDate(range.start), fromCalendarDate(range.end), nowMs), "calendar")}
        />
      </div>
    </div>
  );
}

export function PeriodStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-body-2-regular text-text-secondary">{label}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-2 text-body-medium tabular-nums text-text-primary">
        {value}
        {hint ? <span className="text-body-2-regular text-text-secondary">{hint}</span> : null}
      </dd>
    </div>
  );
}
