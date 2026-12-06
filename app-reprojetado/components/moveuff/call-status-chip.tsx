import { CheckCircleIcon, MapPinIcon, TimerIcon, type IconComponent } from "@/components/foundations/icons";
import { CALL_STATUS_LABEL, type CallStatus } from "@/lib/moveuff/operations";
import { cx } from "@/utils/cx";

const TONE: Record<CallStatus, { icon: IconComponent; classes: string }> = {
  open: { icon: TimerIcon, classes: "bg-accent-tint text-accent-ink" },
  enroute: { icon: MapPinIcon, classes: "bg-state-info-soft text-state-info" },
  done: { icon: CheckCircleIcon, classes: "bg-state-ok-soft text-state-ok" },
};

export function CallStatusChip({ status, className }: { status: CallStatus; className?: string }) {
  const { icon: Icon, classes } = TONE[status];
  return (
    <span className={cx("inline-flex items-center gap-2 whitespace-nowrap rounded-md px-2 py-0.5 text-body-2-medium", classes, className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {CALL_STATUS_LABEL[status]}
    </span>
  );
}
