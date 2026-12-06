import { formatAge } from "@/lib/moveuff/format";
import { cx } from "@/utils/cx";

export function DataAge({
  ageMs,
  staleAfterMs = 10 * 60_000,
  compact = false,
  className,
}: {
  ageMs: number | null;
  staleAfterMs?: number;
  compact?: boolean;
  className?: string;
}) {
  if (ageMs === null) {
    return <span className={cx("text-body-2-regular text-text-tertiary", className)}>sem leitura</span>;
  }
  const stale = ageMs >= staleAfterMs;
  const full = formatAge(ageMs);
  return (
    <span
      title={compact ? full : undefined}
      className={cx(
        compact ? "text-caption-1-regular" : "text-body-2-regular",
        "tabular-nums",
        stale ? "text-text-tertiary" : "text-text-secondary",
        className,
      )}
    >
      {compact ? full.replace(/^Há /, "") : full}
    </span>
  );
}
