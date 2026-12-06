import { ArrowLeftIcon, ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon, SidebarIcon } from "@/components/foundations/icons";

const directionalIcons: ReadonlySet<unknown> = new Set([
  ArrowLeftIcon, ChevronLeftIcon, ArrowRightIcon, ChevronRightIcon,
  SidebarIcon, SidebarIcon,
]);

export function directionalIconClass(icon: unknown): string | undefined {
  return directionalIcons.has(icon) ? "rtl:rotate-180" : undefined;
}
