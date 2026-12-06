"use client";

import { ArchiveIcon, ArrowLeftIcon, ChevronRightIcon, SendIcon, ToolsIcon } from "@/components/foundations/icons";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { Radio, RadioGroup } from "@/components/base/radio/radio";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import { CopyButton } from "@/components/moveuff/copy-button";
import { DispatchModal } from "@/components/moveuff/dispatch-modal";
import { useOperations } from "@/components/moveuff/operations-provider";
import { Card, EmptyState, Page, PageHeader } from "@/components/moveuff/page-header";
import { ReportStatusChip } from "@/components/moveuff/report-status-chip";
import { useSound } from "@/components/moveuff/sound-provider";
import { causeOf } from "@/lib/moveuff/fleet-state";
import { scenarioDateYearTime } from "@/lib/moveuff/format";
import { CALL_STATUS_LABEL, canAdvance, stateOf } from "@/lib/moveuff/operations";
import {
  ARCHIVE_REASON_LABEL,
  REPORT_CATEGORY_LABEL,
  archiveOf,
  callOf,
  repliesOf,
  reportCallNote,
  reportStatus,
  reportsFor,
  type ArchiveReason,
} from "@/lib/moveuff/reports";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-separator-border py-2 last:border-b-0 max-sm:flex-col max-sm:items-start max-sm:gap-0.5">
      <dt className="shrink-0 text-body-regular text-text-secondary">{label}</dt>
      <dd className="min-w-0 text-end text-body-medium text-text-primary max-sm:text-start">{children}</dd>
    </div>
  );
}

export default function RelatoPage() {
  const params = useParams<{ id: string }>();
  const { runtime, sessionId } = useStudy();
  const snapshot = useStudySnapshot();
  const { state, advance, archiveReport, sendMessage } = useOperations();
  const sound = useSound();
  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [reason, setReason] = useState<ArchiveReason>("solved");
  const [reply, setReply] = useState("");

  const report = useMemo(
    () => reportsFor(runtime.getScenario()).find((r) => r.id === params.id) ?? null,
    [runtime, params.id],
  );

  const back = (
    <div>
      <ButtonLink href={`/relatos${suffix}`} variant="ghost" size="small" leadingIcon={ArrowLeftIcon}>
        Relatos
      </ButtonLink>
    </div>
  );

  if (!report) {
    return (
      <Page routeId="route-report-missing">
        {back}
        <EmptyState title="Relato não encontrado.">
          Este relato não existe neste cenário. Volte para Relatos de usuários para ver os recebidos.
        </EmptyState>
      </Page>
    );
  }

  const bike = snapshot.bikes.find((b) => b.id === report.bikeId) ?? null;
  const status = reportStatus(report, state);
  const call = callOf(report, state);
  const archive = archiveOf(report, state);
  const replies = repliesOf(report, state);
  const canDispatch = bike !== null && status === "new" && canAdvance(stateOf(state, bike.id), "dispatched");
  const position = `${report.position.lat.toFixed(6)}, ${report.position.lng.toFixed(6)}`;

  const history: Array<{ key: string; atIso: string; title: string; detail: string }> = [
    { key: "received", atIso: report.atIso, title: "Relato recebido pelo app", detail: `De ${report.userCode}` },
    ...replies.map((m) => ({ key: m.id, atIso: m.atIso, title: "Resposta enviada ao usuário", detail: m.text })),
    ...(call
      ? call.history.map((h) => ({
          key: `${call.id}-${h.status}`,
          atIso: h.atIso,
          title: `Chamado ${call.id}: ${CALL_STATUS_LABEL[h.status].toLowerCase()}`,
          detail: h.author,
        }))
      : []),
    ...(archive
      ? [{ key: "archived", atIso: archive.atIso, title: "Relato arquivado", detail: `${ARCHIVE_REASON_LABEL[archive.reason]} · ${archive.author}` }]
      : []),
  ].sort((a, b) => a.atIso.localeCompare(b.atIso));

  const confirmArchive = () => {
    archiveReport(report.id, report.bikeId, reason);
    if (bike && causeOf(bike) === "user-report") {
      const current = stateOf(state, bike.id);
      if (current === "new") advance(bike.id, "acknowledged");
      if (current === "new" || current === "acknowledged") advance(bike.id, "resolved");
    }
    sound.ui("success");
    toast.success(`Relato ${report.id} arquivado`, { description: ARCHIVE_REASON_LABEL[reason] });
    setArchiveOpen(false);
  };

  return (
    <Page routeId={`route-report-${report.id}`}>
      {back}
      <PageHeader
        title={`Relato ${report.id}`}
        titleAddon={<ReportStatusChip status={status} />}
        description={
          <>
            Recebido pelo app em <span className="tabular-nums">{scenarioDateYearTime(report.atIso)}</span>, de{" "}
            <span className="tabular-nums">{report.userCode}</span>.
          </>
        }
        actions={
          status === "new" ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" leadingIcon={ArchiveIcon} onClick={() => setArchiveOpen(true)} data-study-id="report-archive">
                Arquivar
              </Button>
              {canDispatch ? (
                <Button leadingIcon={ToolsIcon} onClick={() => setDispatchOpen(true)} data-study-id="report-dispatch">
                  Abrir chamado
                </Button>
              ) : null}
            </div>
          ) : call ? (
            <ButtonLink href={`/chamados/${call.id}${suffix}`} variant="secondary" trailingIcon={ChevronRightIcon}>
              Ver chamado {call.id}
            </ButtonLink>
          ) : undefined
        }
      />

      <Card title="O que o usuário relatou">
        <blockquote className="text-pretty rounded-xl bg-background-secondary-default px-4 py-4 text-body-regular text-text-primary">
          {report.text}
        </blockquote>
        <dl className="flex flex-col">
          <Row label="Problema">{REPORT_CATEGORY_LABEL[report.category]}</Row>
          <Row label="Bicicleta">
            <Link
              href={`/bicicleta/${report.bikeId}${suffix}`}
              className="inline-flex items-center gap-1 text-accent-ink outline-none hover:underline focus-visible:underline"
            >
              <span className="tabular-nums">{report.bikeId}</span>
              <ChevronRightIcon className="size-4" aria-hidden />
            </Link>
          </Row>
          <Row label="Onde estava">
            <span className="inline-flex items-center gap-1">
              <span className="whitespace-nowrap tabular-nums">{position}</span>
              <CopyButton value={position} label="coordenadas" />
            </span>
          </Row>
          <Row label="Usuário">
            <span className="tabular-nums">{report.userCode}</span>
            <span className="font-normal text-text-secondary"> · contato só pelo app</span>
          </Row>
        </dl>
      </Card>

      <Card title="Responder ao usuário" description="A mensagem chega como notificação no app. Também aparece em Mensagens ao usuário.">
        {replies.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {replies.map((m) => (
              <li key={m.id} className="flex flex-col gap-0.5 rounded-xl border border-border-button-default px-4 py-2">
                <span className="text-caption-1-medium tabular-nums text-text-tertiary">{scenarioDateYearTime(m.atIso)}</span>
                <span className="text-pretty text-body-regular text-text-primary">{m.text}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <Textarea
          aria-label="Resposta ao usuário"
          value={reply}
          onChange={setReply}
          rows={2}
          maxLength={280}
          showCount
          placeholder="Ex.: Obrigado pelo aviso. A equipe vai recolher a bicicleta."
        />
        <div className="-mt-6">
          <Button
            size="small"
            leadingIcon={SendIcon}
            disabled={reply.trim().length === 0}
            data-study-id="report-reply"
            onClick={() => {
              sendMessage(report.bikeId, report.userCode, reply);
              sound.ui("success");
              toast.success("Resposta enviada", { description: `Para ${report.userCode}.` });
              setReply("");
            }}
          >
            Enviar pelo app
          </Button>
        </div>
      </Card>

      <Card title="Histórico">
        <ol className="flex flex-col">
          {history.map((h) => (
            <li key={h.key} className="flex gap-4 border-b border-separator-border py-2 last:border-b-0">
              <span className="w-32 shrink-0 text-body-2-regular tabular-nums text-text-secondary">{scenarioDateYearTime(h.atIso)}</span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-body-medium text-text-primary">{h.title}</span>
                <span className="text-pretty text-body-2-regular text-text-secondary">{h.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>

      {bike ? (
        <DispatchModal
          bike={bike}
          defaultNote={reportCallNote(report)}
          isOpen={dispatchOpen}
          onOpenChange={setDispatchOpen}
        />
      ) : null}

      <Modal isOpen={archiveOpen} onOpenChange={setArchiveOpen} size="sm" aria-label={`Arquivar o relato ${report.id}`}>
        {({ close }) => (
          <>
            <ModalHeader
              title={`Arquivar o relato ${report.id}?`}
              description="Ele sai dos novos e fica em Arquivados. O motivo vai para o histórico e para o Registro."
            />
            <ModalBody>
              <RadioGroup aria-label="Motivo do arquivamento" value={reason} onChange={(v) => setReason(v as ArchiveReason)} className="gap-4">
                {(Object.keys(ARCHIVE_REASON_LABEL) as ArchiveReason[]).map((key) => (
                  <Radio key={key} value={key}>
                    {ARCHIVE_REASON_LABEL[key]}
                  </Radio>
                ))}
              </RadioGroup>
            </ModalBody>
            <ModalFooter>
              <Button variant="secondary" onClick={close}>
                Cancelar
              </Button>
              <Button leadingIcon={ArchiveIcon} onClick={confirmArchive} data-study-id="report-archive-confirm">
                Arquivar
              </Button>
            </ModalFooter>
          </>
        )}
      </Modal>
    </Page>
  );
}
