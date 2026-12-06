"use client";

import { CloseIcon, SearchIcon, SidebarIcon } from "@/components/foundations/icons";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Kbd } from "@/components/base/kbd/kbd";
import { cx } from "@/utils/cx";
import { NAV_GROUPS } from "./nav";
import { OpenOccurrenceBadge } from "./open-occurrence-badge";
import { OperatorMenu } from "./operator-menu";
import { Collapsible, NavTooltip, SIDEBAR_INNER_WIDTH, SIDEBAR_MOTION } from "./sidebar-parts";

export function AppSidebar({
  selected,
  hrefSuffix,
  onSearch,
  onClose,
}: {
  selected: string;
  hrefSuffix: string;
  onSearch: () => void;
  onClose?: () => void;
}) {
  const mobile = onClose !== undefined;
  const [collapsedState, setCollapsed] = useState(false);
  const collapsed = mobile ? false : collapsedState;
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.ready) })).filter((g) => g.items.length > 0);

  return (
    <aside
      className={cx(
        "flex h-full shrink-0 flex-col overflow-hidden rounded-3xl border border-border-button-white bg-background-secondary-default px-[11px] py-4 shadow-sidebar",
        mobile ? "w-full" : ["hidden md:flex", "transition-[width]", SIDEBAR_MOTION, collapsed ? "w-[3.75rem]" : "w-[16.25rem]"],
      )}
      data-study-id="app-sidebar"
    >
      <div className={cx("flex h-full shrink-0 flex-col gap-4", mobile && "w-full")} style={mobile ? undefined : { width: SIDEBAR_INNER_WIDTH }}>
        <div className={cx("flex w-full", collapsed ? "flex-col-reverse items-start gap-2" : "flex-row items-center justify-between")}>
          <Link href={`/operacao${hrefSuffix}`} aria-label="MoveUFF, ir para a Operação" className="flex h-9 items-center px-1">
            <>
              <Image src="/logo.png" alt="MoveUFF" width={collapsed ? 32 : 84} height={32} className="theme-logo-light h-8 w-auto object-contain" priority />
              <Image src="/logoDark.png" alt="" width={collapsed ? 32 : 84} height={32} className="theme-logo-dark h-8 w-auto object-contain" priority />
            </>
          </Link>
          {mobile ? (
            <button
              type="button"
              aria-label="Fechar o menu"
              onClick={onClose}
              className="flex size-9 cursor-pointer items-center justify-center rounded-md text-foreground-icon-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
            >
              <CloseIcon className="size-5" aria-hidden />
            </button>
          ) : (
          <NavTooltip label="Expandir a barra lateral" enabled={collapsed}>
            <button
              type="button"
              aria-label={collapsed ? "Expandir a barra lateral" : "Recolher a barra lateral"}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((v) => !v)}
              className={cx(
                "cursor-pointer text-foreground-icon-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring rounded-md",
                collapsed && "flex w-9 items-center justify-center",
              )}
            >
              <SidebarIcon
                className={cx("size-5 transition-transform", SIDEBAR_MOTION, collapsed ? "rtl:-scale-x-100" : "-scale-x-100 rtl:scale-x-100")}
                aria-hidden
              />
            </button>
          </NavTooltip>
          )}
        </div>

        <NavTooltip label="Buscar bicicleta" enabled={collapsed}>
          <button
            type="button"
            aria-label={collapsed ? "Buscar bicicleta" : undefined}
            aria-keyshortcuts={mobile ? undefined : "Meta+K"}
            onClick={() => {
              onClose?.();
              onSearch();
            }}
            data-study-id="search-palette-trigger"
            className={cx(
              "flex cursor-pointer items-center gap-2 rounded-full bg-background-tertiary-default p-2 outline-none",
              "transition-[width,background-color]",
              SIDEBAR_MOTION,
              "hover:bg-background-tertiary-hover/55",
              "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
              collapsed ? "w-9" : "w-full",
            )}
          >
            <span className={cx("flex min-w-0 items-center gap-2", !collapsed && "flex-1")}>
              <SearchIcon className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
              <Collapsible collapsed={collapsed}>
                <span className="text-body-medium whitespace-nowrap text-text-secondary">Buscar bicicleta</span>
              </Collapsible>
            </span>
            {mobile ? null : (
              <Collapsible collapsed={collapsed}>
                <Kbd aria-hidden>⌘K</Kbd>
              </Collapsible>
            )}
          </button>
        </NavTooltip>

        <nav aria-label="Navegação principal" className="-mx-2 -my-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-2 [scrollbar-width:none]">
          {groups.map((group) => {
            const showHeading = groups.length > 1 && !(group.items.length === 1 && group.items[0].label === group.label);
            return (
              <div key={group.label} className="flex flex-col gap-1">
                {showHeading ? (
                  <div className="moveuff-expand" data-open={!collapsed} aria-hidden={collapsed || undefined}>
                    <div>
                      <span
                        className={cx(
                          "block whitespace-nowrap px-2 pb-1 text-caption-1-semibold text-text-tertiary transition-opacity",
                          SIDEBAR_MOTION,
                          collapsed && "opacity-0",
                        )}
                      >
                        {group.label}
                      </span>
                    </div>
                  </div>
                ) : null}
                {group.items.map((item) => {
                  const isSelected = item.key === selected;
                  return (
                    <NavTooltip key={item.key} label={item.label} enabled={collapsed}>
                      <Link
                        href={`${item.href}${hrefSuffix}`}
                        aria-current={isSelected ? "page" : undefined}
                        onClick={onClose}
                        aria-label={collapsed ? item.label : undefined}
                        data-study-id={`nav-${item.key}`}
                        className={cx(
                          "relative flex items-center gap-2 overflow-hidden rounded-2lg p-2 outline-none",
                          "transition-[width,background-color]",
                          SIDEBAR_MOTION,
                          "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                          collapsed ? "w-9" : "w-full",
                          isSelected ? "bg-linear-to-b from-accent-500 to-accent-600 shadow-nav-selected" : "hover:bg-row-hover",
                        )}
                      >
                        <item.icon className={cx("size-5 shrink-0", isSelected ? "text-white" : "text-foreground-icon-secondary")} aria-hidden />
                        <Collapsible collapsed={collapsed}>
                          <span className={cx("text-body-medium whitespace-nowrap", isSelected ? "text-white" : "text-text-secondary")}>
                            {item.label}
                          </span>
                        </Collapsible>
                        {item.key === "operacao" ? <OpenOccurrenceBadge collapsed={collapsed} selected={isSelected} /> : null}
                      </Link>
                    </NavTooltip>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-separator-border pt-2">
          <OperatorMenu collapsed={collapsed} hrefSuffix={hrefSuffix} fill={mobile} />
        </div>
      </div>
    </aside>
  );
}
