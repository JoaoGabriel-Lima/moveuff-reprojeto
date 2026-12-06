"use client";

import { AlertCircleIcon, AlertTriangleIcon, CheckCircleIcon } from "@/components/foundations/icons";
import { GENERATION_LABEL, type GenerationStatus } from "@/lib/moveuff/energy";
import { cx } from "@/utils/cx";

const ICON = { ok: CheckCircleIcon, low: AlertTriangleIcon, none: AlertCircleIcon } as const;
const TONE: Record<GenerationStatus, string> = {
  ok: "bg-state-ok-soft text-state-ok",
  low: "bg-state-warn-soft text-state-warn",
  none: "bg-state-crit-soft text-state-crit",
};
const TEXT_TONE: Record<GenerationStatus, string> = { ok: "text-state-ok", low: "text-state-warn", none: "text-state-crit" };

export const generationTextTone = (status: GenerationStatus) => TEXT_TONE[status];

export function GenerationChip({ status, className }: { status: GenerationStatus; className?: string }) {
  const Icon = ICON[status];
  return (
    <span className={cx("inline-flex items-center gap-2 whitespace-nowrap rounded-md px-2 py-0.5 text-body-2-medium", TONE[status], className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {GENERATION_LABEL[status]}
    </span>
  );
}
