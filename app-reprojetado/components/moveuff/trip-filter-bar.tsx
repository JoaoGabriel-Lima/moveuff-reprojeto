"use client";

import { CalendarDate } from "@internationalized/date";
import { useRef, useState } from "react";
import { CalendarIcon, SearchIcon } from "@/components/foundations/icons";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { SCENARIO_UTC_OFFSET_MIN } from "@/lib/moveuff/format";
import { LOAN_HISTORY_DAYS } from "@/lib/moveuff/loan";
import {
  DAY_PARTS,
  DAY_RANGES,
  DEFAULT_TRIP_FILTER,
  isFiltered,
  rangeKeyOf,
  type DayPart,
  type TripFilter,
} from "@/lib/moveuff/trip-filter";
import { useTelemetry } from "@/providers/telemetry-provider";
import { DateRangePopover } from "./date-range-popover";

const pad = (n: number) => String(n).padStart(2, "0");
const short = (d: CalendarDate) => `${pad(d.day)}/${pad(d.month)}`;

function todayOf(scenarioIso: string): CalendarDate {
  const d = new Date(
    Date.parse(scenarioIso) + SCENARIO_UTC_OFFSET_MIN * 60_000,
  );
  return new CalendarDate(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
  );
}

export function TripFilterBar({
  filter,
  onChange,
  scenarioIso,
  studyId,
}: {
  filter: TripFilter;
  onChange: (next: TripFilter) => void;
  scenarioIso: string;
  studyId: string;
}) {
  const { track } = useTelemetry();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const today = todayOf(scenarioIso);
  const first = today.subtract({ days: filter.fromDaysAgo });
  const last = today.subtract({ days: filter.toDaysAgo });
  const rangeKey = rangeKeyOf(filter);

  const change = (next: TripFilter, field: string) => {
    onChange(next);
    track("filter_changed", `${studyId}-${field}`, {
      from: next.fromDaysAgo,
      to: next.toDaysAgo,
      dayPart: next.dayPart,
      user: next.user.length > 0,
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2" data-study-id={studyId}>
      <SegmentedControl
        aria-label="Faixa de dias"
        selectedKeys={[rangeKey ?? "custom"]}
        onSelectionChange={(keys) => {
          const key = [...keys][0];
          const range = DAY_RANGES.find((r) => r.key === key);
          if (range)
            change(
              { ...filter, fromDaysAgo: range.days, toDaysAgo: 0 },
              "range",
            );
        }}
      >
        {DAY_RANGES.map((r) => (
          <SegmentedControlItem key={r.key} id={r.key}>
            {r.label}
          </SegmentedControlItem>
        ))}
        {rangeKey ? null : (
          <SegmentedControlItem id="custom">Personalizado</SegmentedControlItem>
        )}
      </SegmentedControl>
      <Button
        ref={trigger}
        variant="secondary"
        leadingIcon={CalendarIcon}
        aria-label={`Escolher os dias. Mostrando de ${short(first)} a ${short(last)}`}
        aria-expanded={calendarOpen}
        onClick={() => setCalendarOpen((o) => !o)}
      >
        <span className="tabular-nums">
          {filter.fromDaysAgo === filter.toDaysAgo
            ? short(first)
            : `${short(first)} – ${short(last)}`}
        </span>
      </Button>
      <DateRangePopover
        aria-label="Dias dos usos"
        triggerRef={trigger}
        isOpen={calendarOpen}
        onOpenChange={setCalendarOpen}
        value={{ start: first, end: last }}
        minValue={today.subtract({ days: LOAN_HISTORY_DAYS })}
        maxValue={today}
        onApply={(range) =>
          change(
            {
              ...filter,
              fromDaysAgo: today.compare(range.start),
              toDaysAgo: today.compare(range.end),
            },
            "calendar",
          )
        }
      />
      <Select
        aria-label="Período do dia"
        selectedKey={filter.dayPart}
        onSelectionChange={(key) =>
          change({ ...filter, dayPart: key as DayPart }, "day-part")
        }
        className="w-44"
        triggerClassName="h-9 py-0"
      >
        {(Object.keys(DAY_PARTS) as DayPart[]).map((part) => (
          <SelectItem key={part} id={part}>
            {DAY_PARTS[part].label}
          </SelectItem>
        ))}
      </Select>
      <Input
        aria-label="Buscar pelo usuário"
        leadingIcon={SearchIcon}
        placeholder="Usuário, ex.: 5A81"
        value={filter.user}
        onChange={(user) => onChange({ ...filter, user })}
        onBlur={() =>
          track("filter_changed", `${studyId}-user`, {
            user: filter.user.length > 0,
          })
        }
        className="w-48"
      />
      {isFiltered(filter) ? (
        <Button
          variant="ghost"

          onClick={() => change(DEFAULT_TRIP_FILTER, "clear")}
        >
          Limpar
        </Button>
      ) : null}
    </div>
  );
}
