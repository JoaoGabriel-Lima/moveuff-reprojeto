import { AlertCircleIcon, BatteryLowIcon, ChatIcon, CheckIcon, DropIcon, MapPinIcon, PauseCircleIcon, PlugIcon, SpeedIcon, ThermometerIcon, TimerIcon, UndoIcon, WifiOffIcon, WifiWeakIcon, type IconComponent } from "@/components/foundations/icons";
import type { FleetCause } from "@/lib/moveuff/fleet-state";

const ICONS: Record<FleetCause, IconComponent> = {
  none: CheckIcon,
  "comm-degraded": WifiWeakIcon,
  "comm-lost": WifiOffIcon,
  "comm-lost-long": WifiOffIcon,
  "battery-low": BatteryLowIcon,
  "out-of-area": MapPinIcon,
  speed: SpeedIcon,
  "battery-removed": PlugIcon,
  temperature: ThermometerIcon,
  hydrogen: DropIcon,
  "long-use": TimerIcon,
  "long-idle": PauseCircleIcon,
  "quick-return": UndoIcon,
  "user-report": ChatIcon,
  generic: AlertCircleIcon,
};

export function CauseIcon({ cause, className }: { cause: FleetCause; className?: string }) {
  const Icon = ICONS[cause];
  return <Icon className={className} aria-hidden />;
}
