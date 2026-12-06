"use client";

import type { CalendarDate } from "@internationalized/date";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Dialog, I18nProvider, Popover } from "react-aria-components";
import { Button } from "@/components/base/buttons/button";
import { DateRangeCalendar } from "@/components/base/date-picker/date-calendar";
import { popoverClassName } from "@/components/base/date-picker/shared";
import { useDismissOnOutsidePress } from "@/utils/use-dismiss-on-outside-press";

export interface DayRange {
  start: CalendarDate;
  end: CalendarDate;
}

export function DateRangePopover({
  triggerRef,
  isOpen,
  onOpenChange,
  value,
  onApply,
  minValue,
  maxValue,
  "aria-label": ariaLabel,
}: {
  triggerRef: RefObject<HTMLElement | null>;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  value: DayRange;
  onApply: (range: DayRange) => void;
  minValue: CalendarDate;
  maxValue: CalendarDate;
  "aria-label": string;
}) {
  const popoverRef = useRef<HTMLElement>(null);
  const [pending, setPending] = useState<DayRange>(value);
  const [openKey, setOpenKey] = useState(0);
  useEffect(() => {
    if (isOpen) {
      setPending(value);
      setOpenKey((k) => k + 1);
    }
  }, [isOpen]);
  useDismissOnOutsidePress(isOpen, () => onOpenChange(false), [triggerRef, popoverRef]);

  const pad = (n: number) => String(n).padStart(2, "0");
  const short = (d: CalendarDate) => `${pad(d.day)}/${pad(d.month)}`;
  const days = pending.end.compare(pending.start) + 1;
  const summary = days === 1 ? `${short(pending.start)}/${pending.start.year}` : `${short(pending.start)} – ${short(pending.end)}`;

  return (
    <I18nProvider locale="pt-BR">
      <Popover ref={popoverRef} triggerRef={triggerRef} isOpen={isOpen} onOpenChange={onOpenChange} offset={6} placement="bottom end" isNonModal className={popoverClassName}>
        <Dialog aria-label={ariaLabel} className="flex flex-col gap-4 p-2 pb-4 outline-none">
          <DateRangeCalendar
            key={openKey}
            aria-label={ariaLabel}
            visibleMonths={1}
            value={pending}
            onChange={(range) => range && setPending({ start: range.start, end: range.end })}
            minValue={minValue}
            maxValue={maxValue}
          />
          <div className="flex w-[20.375rem] items-center justify-between gap-2 ps-4 pe-1">
            <span className="flex min-w-0 flex-col" aria-live="polite">
              <span className="truncate text-body-medium tabular-nums text-text-primary">{summary}</span>
              <span className="text-body-2-regular tabular-nums text-text-secondary">{days === 1 ? "1 dia" : `${days} dias`}</span>
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="secondary" size="small" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                size="small"
                onClick={() => {
                  onApply(pending);
                  onOpenChange(false);
                }}
              >
                Aplicar
              </Button>
            </div>
          </div>
        </Dialog>
      </Popover>
    </I18nProvider>
  );
}
