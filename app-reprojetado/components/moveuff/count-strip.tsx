"use client";

import { ToggleButton, ToggleButtonGroup } from "react-aria-components";
import type { FleetCounts, FleetFilter } from "@/lib/moveuff/fleet-state";
import { cx } from "@/utils/cx";
import { StateIcon } from "./state-icons";

const ITEMS: ReadonlyArray<{
  key: FleetFilter;
  label: string;
  tone: string;
  level?: "warn" | "offline";
}> = [
  { key: "all", label: "Todas", tone: "text-text-primary" },
  { key: "inUse", label: "Em uso", tone: "text-text-primary" },
  { key: "docked", label: "Nas estações", tone: "text-text-primary" },
  { key: "attention", label: "Em atenção", tone: "text-state-warn", level: "warn" },
  { key: "offline", label: "Sem comunicação", tone: "text-state-offline", level: "offline" },
];

export function CountStrip({
  counts,
  filter,
  onFilterChange,
}: {
  counts: FleetCounts;
  filter: FleetFilter;
  onFilterChange: (next: FleetFilter) => void;
}) {
  const total = counts.inUse + counts.docked + counts.attention + counts.offline;
  return (
    <ToggleButtonGroup
      aria-label="Filtrar a frota por situação"
      selectionMode="single"
      selectedKeys={[filter]}
      onSelectionChange={(keys) => {
        const [next] = [...keys];
        onFilterChange((next as FleetFilter | undefined) ?? "all");
      }}
      className="grid grid-cols-2 gap-4 md:grid-cols-5 max-md:flex max-md:gap-2 max-md:overflow-x-auto max-md:[scrollbar-width:none]"
      data-study-id="count-strip"
    >
      {ITEMS.map((item) => (
        <ToggleButton
          key={item.key}
          id={item.key}
          data-study-id={`count-${item.key}`}
          className={cx(
            "flex cursor-pointer items-center justify-between gap-4 rounded-2xl border bg-background-primary-default px-4 py-4 text-start",
            "max-md:shrink-0 max-md:gap-3 max-md:rounded-full max-md:px-3 max-md:py-2",
            "border-border-button-default transition-colors duration-150",
            "hover:bg-row-hover active:bg-background-primary-active",
            "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
            "data-[selected]:border-accent-line data-[selected]:bg-accent-wash",
          )}
        >
          <span className="flex min-w-0 items-center gap-2 text-body-regular text-text-secondary">
            {item.level ? <StateIcon level={item.level} className={cx("size-3.5 shrink-0", item.tone)} /> : null}
            <span className="truncate">{item.label}</span>
          </span>
          <span className={cx("text-title-1-medium tabular-nums max-md:text-headline-semibold", (item.key === "all" ? total : counts[item.key]) > 0 ? item.tone : "text-text-tertiary")}>
            {item.key === "all" ? total : counts[item.key]}
          </span>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
