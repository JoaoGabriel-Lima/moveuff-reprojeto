"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BatteryChargeIcon } from "@/components/foundations/icons";
import { LOW_BATTERY } from "@/lib/moveuff/occurrence";
import type { BikeFacts as Facts } from "@/lib/moveuff/bike-facts";
import { cx } from "@/utils/cx";
import { SignalBars } from "./signal-bars";

function Row({ label, children, center = false }: { label: string; children: ReactNode;  center?: boolean }) {
  return (
    <div className={cx("flex flex-col items-start gap-0.5 py-2 @md:flex-row @md:justify-between @md:gap-4", center ? "@md:items-center" : "@md:items-baseline")}>
      <dt className="shrink-0 text-body-2-medium text-text-secondary @md:text-body-2-regular">{label}</dt>
      <dd className="min-w-0 text-start text-body-2-medium text-text-primary @md:text-end">{children}</dd>
    </div>
  );
}

function othersText(normal: number, total: number): string {
  if (total === 1) return normal === 1 ? "A outra comunica normalmente" : "A outra não comunica";
  if (normal === total) return `Todas as ${total} comunicam normalmente`;
  if (normal === 0) return `Nenhuma das ${total} comunica`;
  return `${normal} das ${total} comunicam normalmente`;
}

const LINK = "ms-4 text-body-2-medium text-accent-ink underline decoration-accent-ink/40 underline-offset-2 hover:decoration-accent-ink focus-visible:decoration-accent-ink outline-none";

export function BikeFacts({
  facts,
  showLoan = true,
  loanHref,
  onLoanHistory,
  messageHref,
  showOthers = true,
  showFaultCode = false,
}: {
  facts: Facts;
  showLoan?: boolean;
  loanHref?: string;
  onLoanHistory?: () => void;
  messageHref?: string;
  showOthers?: boolean;
  showFaultCode?: boolean;
}) {
  const { batteryPercent, batteryLow, nearest, positionIsStale, lastReadingTime, others, loan, charging, faultCode, communication } = facts;
  return (
    <dl className="@container flex flex-col divide-y divide-separator-border" data-study-id="bike-facts">
      <Row label="Bateria" center>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 @md:justify-end">
          {charging !== null ? (
            <span className={cx("inline-flex items-center gap-1 font-normal", charging ? "text-state-ok" : "text-text-secondary")}>
              {charging ? <BatteryChargeIcon className="size-4 shrink-0" aria-hidden /> : null}
              <span>{charging ? "Carregando" : "Não está carregando"}</span>
            </span>
          ) : null}
          <span className="inline-flex items-baseline gap-2">
            <span className={cx("tabular-nums", batteryLow && "text-state-warn")}>{batteryPercent}%</span>
            {batteryLow ? <span className="font-normal text-text-secondary">abaixo de {LOW_BATTERY}%</span> : null}
          </span>
        </span>
      </Row>
      <Row label="Sinal">
        <SignalBars communication={communication} showLabel className="@md:justify-end" />
      </Row>
      {showFaultCode ? (
        <Row label="Código do controlador">
          {faultCode ? (
            <>
              <span className="tabular-nums">{faultCode.code}</span>{" "}
              <span className="font-normal text-text-secondary">{faultCode.description}</span>
            </>
          ) : (
            <span className="font-normal text-text-secondary">Não informado</span>
          )}
        </Row>
      ) : null}
      {showOthers && others ? (
        <Row label="Outras bicicletas">
          <span className="font-normal">{othersText(others.normal, others.total)}</span>
        </Row>
      ) : null}
      {nearest ? (
        <Row label={positionIsStale ? "Última posição" : "Posição"}>
          <span className="tabular-nums">{nearest.distance}</span>{" "}
          <span className="font-normal text-text-secondary">da {nearest.name}</span>
          {positionIsStale ? <span className="ms-2 font-normal tabular-nums text-text-secondary">· {lastReadingTime}</span> : null}
        </Row>
      ) : null}
      {showLoan ? (
        <Row label="Uso">
          {loan ? (
            <>
              <span className="tabular-nums">{loan.userCode}</span>{" "}
              <span className="font-normal tabular-nums text-text-secondary">há {loan.sinceMinutes} min</span>
            </>
          ) : (
            <span className="font-normal text-text-secondary">Na doca, sem uso em andamento</span>
          )}
          {loan && messageHref ? (
            <Link href={messageHref} className={LINK} data-study-id="loan-message-link">
              Avisar
            </Link>
          ) : null}
          {onLoanHistory ? (
            <button type="button" className={LINK} onClick={onLoanHistory} data-study-id="loan-history-link">
              Histórico
            </button>
          ) : loanHref ? (
            <Link href={loanHref} className={LINK} data-study-id="loan-history-link">
              Histórico
            </Link>
          ) : null}
        </Row>
      ) : null}
    </dl>
  );
}
