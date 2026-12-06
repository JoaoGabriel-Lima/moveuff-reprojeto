import { LEVEL_LABEL, type FleetLevel } from "@/lib/moveuff/fleet-state";
import { cx } from "@/utils/cx";
import { StateIcon } from "./state-icons";

const TONE: Record<FleetLevel, string> = {
  ok: "bg-state-ok-soft text-state-ok",
  warn: "bg-state-warn-soft text-state-warn",
  crit: "bg-state-crit-soft text-state-crit",
  info: "bg-state-info-soft text-state-info",
  offline: "bg-state-offline-soft text-state-offline",
};

export function StatusChip({
  level,
  label,
  size = "md",
  className,
}: {
  level: FleetLevel;
  label?: string;
  size?: "md" | "sm";
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-md py-0.5 whitespace-nowrap",
        size === "sm" ? "gap-1 px-1 text-caption-1-medium" : "gap-2 px-2 text-body-2-medium",
        TONE[level],
        className,
      )}
    >
      <StateIcon level={level} className={cx("shrink-0", size === "sm" ? "size-3" : "size-3.5")} />
      {label ?? LEVEL_LABEL[level]}
    </span>
  );
}
