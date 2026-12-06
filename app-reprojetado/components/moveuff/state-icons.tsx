import { AlertCircleIcon, AlertTriangleIcon, CheckCircleIcon, InfoCircleIcon, ProhibitedIcon, type IconComponent } from "@/components/foundations/icons";
import type { FleetLevel } from "@/lib/moveuff/fleet-state";

const ICONS: Record<FleetLevel, IconComponent> = {
  ok: CheckCircleIcon,
  warn: AlertTriangleIcon,
  crit: AlertCircleIcon,
  info: InfoCircleIcon,
  offline: ProhibitedIcon,
};

export function StateIcon({ level, className }: { level: FleetLevel; className?: string }) {
  const Icon = ICONS[level];
  return <Icon className={className} aria-hidden />;
}
