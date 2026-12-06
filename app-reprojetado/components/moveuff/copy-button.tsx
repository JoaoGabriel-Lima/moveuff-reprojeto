"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import { CheckIcon, CopyIcon } from "@/components/foundations/icons";
import { cx } from "@/utils/cx";

const RESET_MS = 1800;

export function CopySwapIcon({ className }: { className?: string }) {
  return (
    <span className={cx("copy-swap", className)} aria-hidden>
      <CopyIcon className="copy-swap-idle" />
      <CheckIcon className="copy-swap-done" />
    </span>
  );
}

export function CopyButton({
  value,
  label,
  children,
  variant = "ghost",
  size = "small",
}: {
  value: string;
  label: string;
  children?: ReactNode;
  variant?: "ghost" | "secondary";
  size?: "small" | "xs";
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), RESET_MS);
    } catch {
      toast.error("Não foi possível copiar");
    }
  };

  return (
    <>
      <Button
        variant={variant}
        size={size}
        iconOnly={!children}
        leadingIcon={CopySwapIcon}
        className="shrink-0"
        data-copied={copied ? "" : undefined}
        aria-label={children ? undefined : `Copiar ${label}`}
        onClick={copy}
      >
        {children ? (copied ? "Copiado" : children) : null}
      </Button>
      <span role="status" className="sr-only">
        {copied ? `${label} copiado` : ""}
      </span>
    </>
  );
}
