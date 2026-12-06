"use client";

import { buildOccurrence } from "@/lib/moveuff/occurrence";
import { stateOf } from "@/lib/moveuff/operations";
import { useStudy } from "@/providers/study-provider";
import { cx } from "@/utils/cx";
import { useOperations } from "./operations-provider";

export function useOpenOccurrences(): { count: number; critical: boolean } {
  const { runtime, snapshot } = useStudy();
  const { state } = useOperations();
  let count = 0;
  let critical = false;
  for (const bike of snapshot.bikes) {
    const occurrence = buildOccurrence(bike, {
      bikes: snapshot.bikes,
      stations: snapshot.stations,
      events: runtime.getBikeEvents(bike.id),
      scenarioIso: snapshot.scenarioTime,
    });
    if (!occurrence || stateOf(state, bike.id) === "resolved") continue;
    count += 1;
    if (occurrence.level === "crit") critical = true;
  }
  return { count, critical };
}

export function OpenOccurrenceBadge({ collapsed, selected }: { collapsed: boolean; selected: boolean }) {
  const { count, critical } = useOpenOccurrences();
  if (count === 0) return null;
  if (collapsed) {
    return (
      <span
        className={cx(
          "absolute end-1 top-1 size-2.5 rounded-full border-2",
          critical ? "bg-state-crit" : "bg-state-warn-fill",
          selected ? "border-accent-600" : "border-background-secondary-default",
        )}
      >
        <span className="sr-only">{count} ocorrências abertas</span>
      </span>
    );
  }
  const tone = selected ? "bg-white/20 text-white" : critical ? "bg-state-crit-soft text-state-crit" : "bg-state-warn-soft text-state-warn";
  return (
    <span className={cx("ms-auto inline-flex h-5 min-w-5 items-center justify-center rounded-md px-2 text-caption-1-semibold tabular-nums", tone)}>
      {count}
      <span className="sr-only"> {count === 1 ? "ocorrência aberta" : "ocorrências abertas"}</span>
    </span>
  );
}
