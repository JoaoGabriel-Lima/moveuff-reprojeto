import { BatteryChargeIcon, BikeIcon, ChartIcon, MapIcon, MessageIcon, HistoryIcon, SettingsIcon, ShieldCheckIcon, SupportIcon, ToolsIcon, type IconComponent } from "@/components/foundations/icons";

export interface NavEntry {
  key: string;
  label: string;
  href: string;
  icon: IconComponent;
  ready: boolean;
}

export interface NavGroup {
  label: string;
  items: NavEntry[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Operação",
    items: [{ key: "operacao", label: "Operação", href: "/operacao", icon: MapIcon, ready: true }],
  },
  {
    label: "Ativos",
    items: [
      { key: "frota", label: "Frota", href: "/frota", icon: BikeIcon, ready: true },
      { key: "estacoes", label: "Estações", href: "/estacoes", icon: BatteryChargeIcon, ready: true },
    ],
  },
  {
    label: "Atendimento e campo",
    items: [
      { key: "chamados", label: "Chamados", href: "/chamados", icon: ToolsIcon, ready: true },
      { key: "relatos", label: "Relatos de usuários", href: "/relatos", icon: MessageIcon, ready: true },
      { key: "mensagens", label: "Mensagens ao usuário", href: "/mensagens", icon: SupportIcon, ready: true },
    ],
  },
  {
    label: "Gestão e sistema",
    items: [
      { key: "gestao", label: "Gestão", href: "/gestao", icon: ChartIcon, ready: true },
      { key: "registro", label: "Registro", href: "/registro", icon: HistoryIcon, ready: true },
      { key: "regras", label: "Regras de alerta", href: "/regras", icon: ShieldCheckIcon, ready: true },
      { key: "preferencias", label: "Preferências", href: "/preferencias", icon: SettingsIcon, ready: true },
    ],
  },
];
