import { ArchiveIcon, ToolsIcon, TimerIcon, type IconComponent } from "@/components/foundations/icons";
import { REPORT_STATUS_LABEL, type ReportStatus } from "@/lib/moveuff/reports";
import { cx } from "@/utils/cx";

const TONE: Record<ReportStatus, { icon: IconComponent; classes: string }> = {
  new: { icon: TimerIcon, classes: "bg-accent-tint text-accent-ink" },
  forwarded: { icon: ToolsIcon, classes: "bg-state-info-soft text-state-info" },
  archived: { icon: ArchiveIcon, classes: "bg-background-secondary-default text-text-secondary" },
};

export function ReportStatusChip({ status, className }: { status: ReportStatus; className?: string }) {
  const { icon: Icon, classes } = TONE[status];
  return (
    <span className={cx("inline-flex items-center gap-2 whitespace-nowrap rounded-md px-2 py-0.5 text-body-2-medium", classes, className)}>
      <Icon className="size-3.5 shrink-0" aria-hidden />
      {REPORT_STATUS_LABEL[status]}
    </span>
  );
}
