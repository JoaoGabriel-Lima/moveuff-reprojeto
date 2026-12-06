"use client";

import { ChevronUpIcon, LogoutIcon, SettingsIcon } from "@/components/foundations/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "@/components/base/avatar/avatar";
import { Dropdown, DropdownDivider, DropdownItem, DropdownPopover, DropdownTrigger } from "@/components/base/dropdown/dropdown";
import { cx } from "@/utils/cx";
import { usePreferences } from "./preferences-provider";
import { Collapsible, SIDEBAR_MOTION } from "./sidebar-parts";

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export function OperatorMenu({
  collapsed,
  hrefSuffix,
  fill = false,
}: {
  collapsed: boolean;
  hrefSuffix: string;
  fill?: boolean;
}) {
  const { prefs } = usePreferences();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dropdown isOpen={open} onOpenChange={setOpen}>
      <DropdownTrigger
        aria-label={collapsed && !fill ? `Conta de ${prefs.operatorName}` : undefined}
        data-study-id="operator-menu"
        className={cx(
          "flex items-center rounded-xl text-start transition-[background-color,width,padding]",
          SIDEBAR_MOTION,
          "hover:bg-row-hover data-[pressed]:bg-background-tertiary-default",
          collapsed ? "w-9 p-0.5" : "w-full p-2",
        )}
      >
        <Avatar size="md" initials={initialsOf(prefs.operatorName)} className="bg-accent-tint text-accent-ink" aria-hidden />
        {fill ? (
          <span className="flex min-w-0 flex-1 items-center">
            <span className="ms-2 flex min-w-0 flex-1 flex-col">
              <span className="truncate text-body-medium text-text-primary">{prefs.operatorName}</span>
              <span className="truncate text-body-2-regular text-text-secondary">Centro de operações</span>
            </span>
            <ChevronUpIcon className={cx("ms-2 size-4 shrink-0 text-foreground-icon-tertiary transition-transform duration-200", !open && "rotate-180")} aria-hidden />
          </span>
        ) : (
          <Collapsible collapsed={collapsed}>
            <span className="ms-2 flex w-40 shrink-0 flex-col">
              <span className="truncate text-body-medium text-text-primary">{prefs.operatorName}</span>
              <span className="truncate text-body-2-regular text-text-secondary">Centro de operações</span>
            </span>
            <ChevronUpIcon className={cx("ms-2 size-4 shrink-0 text-foreground-icon-tertiary transition-transform duration-200", !open && "rotate-180")} aria-hidden />
          </Collapsible>
        )}
      </DropdownTrigger>
      <DropdownPopover aria-label="Menu da conta" placement="top start" className="w-60 p-2.5" dialogClassName="gap-1">
        <div className="flex flex-col px-2 py-2">
          <span className="text-body-medium text-text-primary">{prefs.operatorName}</span>
          <span className="text-body-2-regular text-text-secondary">Centro de operações</span>
        </div>
        <DropdownDivider />
        <DropdownItem
          className="px-2 py-2"
          onSelect={() => {
            setOpen(false);
            router.push(`/preferencias${hrefSuffix}`);
          }}
        >
          <SettingsIcon className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
          <span className="text-body-medium text-text-primary">Preferências</span>
        </DropdownItem>
        <DropdownItem
          className="px-2 py-2"
          onSelect={() => {
            setOpen(false);
            router.push("/entrar");
          }}
        >
          <LogoutIcon className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
          <span className="text-body-medium text-text-primary">Sair</span>
        </DropdownItem>
      </DropdownPopover>
    </Dropdown>
  );
}
