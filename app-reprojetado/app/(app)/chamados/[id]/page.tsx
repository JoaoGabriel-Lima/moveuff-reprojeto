"use client";

import { ArrowLeftIcon, ChevronRightIcon } from "@/components/foundations/icons";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { CopyButton } from "@/components/moveuff/copy-button";
import { CallNextButton } from "@/components/moveuff/call-next-button";
import { CallStatusChip } from "@/components/moveuff/call-status-chip";
import { useOperations } from "@/components/moveuff/operations-provider";
import { Card, EmptyState, Page, PageHeader } from "@/components/moveuff/page-header";
import { scenarioDateTime } from "@/lib/moveuff/format";
import { CALL_STATUS_LABEL, type CallStatus } from "@/lib/moveuff/operations";
import { useStudy } from "@/providers/study-provider";
import { cx } from "@/utils/cx";
import { VerticalStepper, type StepStatus } from "@/components/moveuff/vertical-stepper";

const STEPS: readonly CallStatus[] = ["open", "enroute", "done"];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-separator-border py-2 last:border-b-0 max-sm:flex-col max-sm:items-start max-sm:gap-0.5">
      <dt className="shrink-0 text-body-regular text-text-secondary">{label}</dt>
      <dd className="min-w-0 text-end text-body-medium text-text-primary max-sm:text-start">{children}</dd>
    </div>
  );
}

export default function ChamadoPage() {
  const params = useParams<{ id: string }>();
  const { sessionId } = useStudy();
  const { state } = useOperations();
  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  const call = state.calls.find((c) => c.id === params.id);

  const back = (
    <div>
      <ButtonLink href={`/chamados${suffix}`} variant="ghost" size="small" leadingIcon={ArrowLeftIcon}>
        Chamados
      </ButtonLink>
    </div>
  );

  if (!call) {
    return (
      <Page routeId="route-call-missing">
        {back}
        <EmptyState title="Chamado não encontrado.">
          Este chamado não existe ou já não está na lista. Volte para Chamados para ver os abertos.
        </EmptyState>
      </Page>
    );
  }

  const position = `${call.position.lat.toFixed(6)}, ${call.position.lng.toFixed(6)}`;
  const reached = new Map(call.history.map((h) => [h.status, h]));
  const lastReached = Math.max(...call.history.map((h) => STEPS.indexOf(h.status)));

  return (
    <Page routeId={`route-call-${call.id}`}>
      {back}
      <PageHeader
        title={`Chamado ${call.id}`}
        description={
          <>
            Aberto por {call.author} em <span className="tabular-nums">{scenarioDateTime(call.createdAtIso)}</span>, para a equipe de manutenção em campo.
          </>
        }
        titleAddon={<CallStatusChip status={call.status} />}
        actions={call.status === "done" ? undefined : <CallNextButton call={call} />}
      />

      <Card title="O que a equipe recebe">
        <dl className="flex flex-col">
          <Row label="Bicicleta">
            <Link
              href={`/bicicleta/${call.bikeId}${suffix}`}
              className="inline-flex items-center gap-1 text-accent-ink outline-none hover:underline focus-visible:underline"
            >
              <span className="tabular-nums">{call.bikeId}</span>
              <ChevronRightIcon className="size-4" aria-hidden />
            </Link>
          </Row>
          <Row label="Última posição">
            <span className="inline-flex flex-wrap items-center gap-x-1">
              <span className="whitespace-nowrap tabular-nums">{position}</span>
              <span className="whitespace-nowrap font-normal tabular-nums text-text-secondary">às {call.positionTime}</span>
              <CopyButton value={position} label="coordenadas" />
            </span>
          </Row>
          <Row label="Hipótese">{call.hypothesisTitle ?? <span className="font-normal text-text-secondary">Sem hipótese definida</span>}</Row>
          <Row label="Instruções">
            {call.note ? <span className="font-normal">{call.note}</span> : <span className="font-normal text-text-secondary">Sem instruções</span>}
          </Row>
        </dl>
        {call.evidence.length > 0 ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-caption-1-semibold text-text-tertiary">Evidências anexadas</h3>
            <ul className="flex flex-col gap-1">
              {call.evidence.map((text) => (
                <li key={text} className="text-pretty text-body-2-regular text-text-secondary">
                  {text}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <Card title="Andamento">
        <VerticalStepper
          aria-label="Andamento do chamado"
          steps={STEPS.map((step, index) => {
            const event = reached.get(step);
            const skipped = !event && index < lastReached;
            const status: StepStatus = event ? "done" : skipped ? "skipped" : index === lastReached + 1 ? "current" : "upcoming";
            return {
              id: step,
              label: CALL_STATUS_LABEL[step],
              status,
              detail: event ? (
                <>
                  <span className="tabular-nums">{scenarioDateTime(event.atIso)}</span> · {event.author}
                </>
              ) : skipped ? (
                "Sem registro"
              ) : status === "current" ? (
                "Próxima etapa"
              ) : (
                "Pendente"
              ),
            };
          })}
        />
      </Card>
    </Page>
  );
}
