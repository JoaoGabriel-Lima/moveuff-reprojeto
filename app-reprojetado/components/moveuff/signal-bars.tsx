import { SIGNAL_BARS_TOTAL, signalOf } from "@/lib/moveuff/signal";
import type { StudyBikeSnapshot } from "@/lib/study/domain";
import { cx } from "@/utils/cx";

const TONE: Record<StudyBikeSnapshot["communication"], string> = {
  normal: "bg-state-ok",
  degraded: "bg-state-warn-fill",
  lost: "bg-state-offline",
};
const HEIGHTS = ["h-1.5", "h-2.5", "h-3.5"] as const;

export function SignalBars({
  communication,
  showLabel = false,
  className,
}: {
  communication: StudyBikeSnapshot["communication"];
  showLabel?: boolean;
  className?: string;
}) {
  const { bars, label } = signalOf(communication);
  return (
    <span
      role="img"
      aria-label={`Sinal ${label.toLowerCase()}, ${bars} de ${SIGNAL_BARS_TOTAL} barras`}
      className={cx("inline-flex items-center gap-2", className)}
    >
      <span aria-hidden className="inline-flex h-3.5 items-end gap-[2px]">
        {HEIGHTS.map((height, index) => (
          <span key={height} className={cx("w-[3px] rounded-[1px]", height, index < bars ? TONE[communication] : "bg-border-button-default")} />
        ))}
      </span>
      {showLabel ? <span aria-hidden>{label}</span> : null}
    </span>
  );
}
