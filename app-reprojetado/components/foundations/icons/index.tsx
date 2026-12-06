import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  Add01Icon as h_Add01Icon,
  Alert01Icon as h_Alert01Icon,
  AlertCircleIcon as h_AlertCircleIcon,
  Analytics01Icon as h_Analytics01Icon,
  Archive01Icon as h_Archive01Icon,
  ArrowDown01Icon as h_ArrowDown01Icon,
  ArrowLeft01Icon as h_ArrowLeft01Icon,
  ArrowLeft02Icon as h_ArrowLeft02Icon,
  ArrowRight01Icon as h_ArrowRight01Icon,
  Calendar03Icon as h_Calendar03Icon,
  PlayIcon as h_PlayIcon,
  PauseIcon as h_PauseIcon,
  Route01Icon as h_Route01Icon,
  ArrowRight02Icon as h_ArrowRight02Icon,
  ArrowTurnBackwardIcon as h_ArrowTurnBackwardIcon,
  ArrowUp01Icon as h_ArrowUp01Icon,
  ArrowUp02Icon as h_ArrowUp02Icon,
  ArrowUpRight01Icon as h_ArrowUpRight01Icon,
  BatteryCharging01Icon as h_BatteryCharging01Icon,
  BatteryLowIcon as h_BatteryLowIcon,
  Bicycle01Icon as h_Bicycle01Icon,
  BinocularsIcon as h_BinocularsIcon,
  BubbleChatIcon as h_BubbleChatIcon,
  Cancel01Icon as h_Cancel01Icon,
  Menu01Icon as h_Menu01Icon,
  CancelCircleIcon as h_CancelCircleIcon,
  CheckmarkCircle02Icon as h_CheckmarkCircle02Icon,
  HistoryIcon as h_HistoryIcon,
  Copy01Icon as h_Copy01Icon,
  CornerDownLeftIcon as h_CornerDownLeftIcon,
  CustomerService01Icon as h_CustomerService01Icon,
  DashboardSpeed01Icon as h_DashboardSpeed01Icon,
  DashboardSpeed02Icon as h_DashboardSpeed02Icon,
  Delete02Icon as h_Delete02Icon,
  Download01Icon as h_Download01Icon,
  DropletIcon as h_DropletIcon,
  Edit02Icon as h_Edit02Icon,
  EyeIcon as h_EyeIcon,
  HelpCircleIcon as h_HelpCircleIcon,
  Home01Icon as h_Home01Icon,
  InformationCircleIcon as h_InformationCircleIcon,
  LockIcon as h_LockIcon,
  Logout01Icon as h_Logout01Icon,
  MapIcon as h_MapIcon,
  MapPinIcon as h_MapPinIcon,
  Message01Icon as h_Message01Icon,
  MinusSignIcon as h_MinusSignIcon,
  Moon02Icon as h_Moon02Icon,
  More01Icon as h_More01Icon,
  Notification01Icon as h_Notification01Icon,
  PauseCircleIcon as h_PauseCircleIcon,
  Plug01Icon as h_Plug01Icon,
  Search01Icon as h_Search01Icon,
  SentIcon as h_SentIcon,
  Settings01Icon as h_Settings01Icon,
  ShieldCheckIcon as h_ShieldCheckIcon,
  SidebarLeftIcon as h_SidebarLeftIcon,
  SirenIcon as h_SirenIcon,
  Sun03Icon as h_Sun03Icon,
  ThermometerIcon as h_ThermometerIcon,
  Tick02Icon as h_Tick02Icon,
  TickDouble01Icon as h_TickDouble01Icon,
  Timer02Icon as h_Timer02Icon,
  ToolsIcon as h_ToolsIcon,
  UserIcon as h_UserIcon,
  WifiDisconnected01Icon as h_WifiDisconnected01Icon,
  WifiOff01Icon as h_WifiOff01Icon,
} from "@hugeicons/core-free-icons";
import type { CSSProperties, ComponentType } from "react";

export interface IconProps {
  className?: string;
  style?: CSSProperties;
  "aria-hidden"?: boolean | "true" | "false";
}

export type IconComponent = ComponentType<IconProps>;

const STROKE = 1.75;

function make(icon: IconSvgElement, name: string): IconComponent {
  const Icon = ({ className, style, ...rest }: IconProps) => (
    <HugeiconsIcon icon={icon} size="1em" strokeWidth={STROKE} className={className} style={style} {...rest} />
  );
  Icon.displayName = name;
  return Icon;
}

export const AlarmIcon = make(h_SirenIcon, "AlarmIcon");
export const AlertCircleIcon = make(h_AlertCircleIcon, "AlertCircleIcon");
export const AlertTriangleIcon = make(h_Alert01Icon, "AlertTriangleIcon");
export const ArchiveIcon = make(h_Archive01Icon, "ArchiveIcon");
export const ArrowLeftIcon = make(h_ArrowLeft02Icon, "ArrowLeftIcon");
export const ArrowRightIcon = make(h_ArrowRight02Icon, "ArrowRightIcon");
export const ArrowUpIcon = make(h_ArrowUp02Icon, "ArrowUpIcon");
export const ArrowUpRightIcon = make(h_ArrowUpRight01Icon, "ArrowUpRightIcon");
export const BatteryChargeIcon = make(h_BatteryCharging01Icon, "BatteryChargeIcon");
export const BatteryLowIcon = make(h_BatteryLowIcon, "BatteryLowIcon");
export const BellIcon = make(h_Notification01Icon, "BellIcon");
export const BikeIcon = make(h_Bicycle01Icon, "BikeIcon");
export const CalendarIcon = make(h_Calendar03Icon, "CalendarIcon");
export const ChartIcon = make(h_Analytics01Icon, "ChartIcon");
export const ChatIcon = make(h_Message01Icon, "ChatIcon");
export const CheckCircleIcon = make(h_CheckmarkCircle02Icon, "CheckCircleIcon");
export const CheckDoubleIcon = make(h_TickDouble01Icon, "CheckDoubleIcon");
export const CheckIcon = make(h_Tick02Icon, "CheckIcon");
export const ChevronDownIcon = make(h_ArrowDown01Icon, "ChevronDownIcon");
export const ChevronLeftIcon = make(h_ArrowLeft01Icon, "ChevronLeftIcon");
export const ChevronRightIcon = make(h_ArrowRight01Icon, "ChevronRightIcon");
export const ChevronUpIcon = make(h_ArrowUp01Icon, "ChevronUpIcon");
export const CloseIcon = make(h_Cancel01Icon, "CloseIcon");
export const MenuIcon = make(h_Menu01Icon, "MenuIcon");
export const CopyIcon = make(h_Copy01Icon, "CopyIcon");
export const DownloadIcon = make(h_Download01Icon, "DownloadIcon");
export const DropIcon = make(h_DropletIcon, "DropIcon");
export const EditIcon = make(h_Edit02Icon, "EditIcon");
export const EnterIcon = make(h_CornerDownLeftIcon, "EnterIcon");
export const EyeIcon = make(h_EyeIcon, "EyeIcon");
export const HelpCircleIcon = make(h_HelpCircleIcon, "HelpCircleIcon");
export const HomeIcon = make(h_Home01Icon, "HomeIcon");
export const InfoCircleIcon = make(h_InformationCircleIcon, "InfoCircleIcon");
export const InspectIcon = make(h_BinocularsIcon, "InspectIcon");
export const LockIcon = make(h_LockIcon, "LockIcon");
export const LogoutIcon = make(h_Logout01Icon, "LogoutIcon");
export const MapIcon = make(h_MapIcon, "MapIcon");
export const MapPinIcon = make(h_MapPinIcon, "MapPinIcon");
export const MessageIcon = make(h_BubbleChatIcon, "MessageIcon");
export const MinusIcon = make(h_MinusSignIcon, "MinusIcon");
export const MoonIcon = make(h_Moon02Icon, "MoonIcon");
export const MoreIcon = make(h_More01Icon, "MoreIcon");
export const PlayIcon = make(h_PlayIcon, "PlayIcon");
export const PauseIcon = make(h_PauseIcon, "PauseIcon");
export const RouteIcon = make(h_Route01Icon, "RouteIcon");
export const PauseCircleIcon = make(h_PauseCircleIcon, "PauseCircleIcon");
export const PlugIcon = make(h_Plug01Icon, "PlugIcon");
export const PlusIcon = make(h_Add01Icon, "PlusIcon");
export const ProhibitedIcon = make(h_CancelCircleIcon, "ProhibitedIcon");
export const HistoryIcon = make(h_HistoryIcon, "HistoryIcon");
export const SearchIcon = make(h_Search01Icon, "SearchIcon");
export const SendIcon = make(h_SentIcon, "SendIcon");
export const SettingsIcon = make(h_Settings01Icon, "SettingsIcon");
export const ShieldCheckIcon = make(h_ShieldCheckIcon, "ShieldCheckIcon");
export const SidebarIcon = make(h_SidebarLeftIcon, "SidebarIcon");
export const SpeedIcon = make(h_DashboardSpeed01Icon, "SpeedIcon");
export const SpeedometerIcon = make(h_DashboardSpeed02Icon, "SpeedometerIcon");
export const SunIcon = make(h_Sun03Icon, "SunIcon");
export const SupportIcon = make(h_CustomerService01Icon, "SupportIcon");
export const ThermometerIcon = make(h_ThermometerIcon, "ThermometerIcon");
export const TimerIcon = make(h_Timer02Icon, "TimerIcon");
export const ToolsIcon = make(h_ToolsIcon, "ToolsIcon");
export const TrashIcon = make(h_Delete02Icon, "TrashIcon");
export const UndoIcon = make(h_ArrowTurnBackwardIcon, "UndoIcon");
export const UserIcon = make(h_UserIcon, "UserIcon");
export const WifiOffIcon = make(h_WifiOff01Icon, "WifiOffIcon");
export const WifiWeakIcon = make(h_WifiDisconnected01Icon, "WifiWeakIcon");
