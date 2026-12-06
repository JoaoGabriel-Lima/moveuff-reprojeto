import type { ReactNode } from "react";
import { cx } from "@/utils/cx";

export function Page({
  routeId,
  children,
}: {
  routeId: string;
  children: ReactNode;
}) {
  return (
    <main
      data-study-id={routeId}
      className="min-h-0 flex-1 overflow-y-auto rounded-3xl"
    >
      <div
        className={cx(
          "moveuff-enter mx-auto flex w-full flex-col gap-6 px-2 py-4 md:px-10 md:py-8",
          "max-w-5xl",
        )}
      >
        {children}
      </div>
    </main>
  );
}

export function PageHeader({
  title,
  titleAddon,
  description,
  actions,
}: {
  title: string;
  titleAddon?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        {titleAddon ? (
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-title-1-medium text-text-primary">{title}</h1>
            {titleAddon}
          </div>
        ) : (
          <h1 className="text-title-1-medium text-text-primary">{title}</h1>
        )}
        {description ? (
          <p className="max-w-2xl text-pretty text-body-regular text-text-secondary">
            {description}
          </p>
        ) : null}
      </div>
      {actions}
    </header>
  );
}

export function EmptyState({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-dashed border-border-button-default p-6">
      <p className="text-body-medium text-text-primary">{title}</p>
      {children ? (
        <p className="max-w-xl text-pretty text-body-regular text-text-secondary">
          {children}
        </p>
      ) : null}
    </div>
  );
}

export function TableCard({
  toolbar,
  footer,
  children,
}: {
  toolbar?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default">
      {toolbar ? (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-separator-border px-4 py-4">
          {toolbar}
        </div>
      ) : null}
      {children}
      {footer ? (
        <div className="border-t border-separator-border px-4 py-4 text-body-2-regular text-text-secondary">
          {footer}
        </div>
      ) : null}
    </section>
  );
}

export function Card({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-6 max-md:p-4",
        className,
      )}
    >
      {title || description ? (
        <header className="flex flex-col gap-1">
          {title ? (
            <h2 className="text-headline-medium text-text-primary">{title}</h2>
          ) : null}
          {description ? (
            <p className="text-pretty text-body-regular text-text-secondary">
              {description}
            </p>
          ) : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
