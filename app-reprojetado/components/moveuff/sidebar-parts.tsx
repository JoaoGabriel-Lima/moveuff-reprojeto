"use client";

import { Focusable } from "react-aria-components";
import type { HTMLAttributes, ReactElement, ReactNode } from "react";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { cx } from "@/utils/cx";

export const SIDEBAR_MOTION = "duration-[260ms] ease-[cubic-bezier(0.77,0,0.175,1)]";

export const SIDEBAR_INNER_WIDTH = "14.75rem";

export function Collapsible({ collapsed, children }: { collapsed: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden={collapsed || undefined}
      className={cx(
        "flex min-w-0 items-center overflow-hidden whitespace-nowrap transition-[max-width,opacity,filter]",
        SIDEBAR_MOTION,
        collapsed ? "max-w-0 opacity-0 blur-[3px]" : "max-w-full opacity-100 blur-0",
      )}
    >
      {children}
    </span>
  );
}

export function NavTooltip({ label, enabled, children }: { label: string; enabled: boolean; children: ReactElement }) {
  return (
    <TooltipTrigger delay={300} closeDelay={0} isDisabled={!enabled}>
      <Focusable>{children as ReactElement<HTMLAttributes<HTMLElement>, string>}</Focusable>
      <Tooltip placement="right" offset={14} size="sm">
        {label}
      </Tooltip>
    </TooltipTrigger>
  );
}
