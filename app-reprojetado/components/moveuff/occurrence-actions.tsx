"use client";

import { CheckDoubleIcon, ChevronRightIcon, EyeIcon, ToolsIcon } from "@/components/foundations/icons";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import { CAUSE_LABEL } from "@/lib/moveuff/fleet-state";
import { CALL_STATUS_LABEL, canAdvance, stateOf } from "@/lib/moveuff/operations";
import type { Occurrence } from "@/lib/moveuff/occurrence";
import { REPORT_STATUS_LABEL, reportCallNote, reportStatus, reportsFor } from "@/lib/moveuff/reports";
import type { StudyBikeSnapshot } from "@/lib/study/domain";
import { useStudy } from "@/providers/study-provider";
import { DispatchModal } from "./dispatch-modal";
import { useOperations } from "./operations-provider";
import { useSound } from "./sound-provider";
import { RemoteActions } from "./remote-actions";

export function OccurrenceActions({ bike, occurrence }: { bike: StudyBikeSnapshot; occurrence: Occurrence }) {
  const { state, advance } = useOperations();
  const sound = useSound();
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const current = stateOf(state, bike.id);
  const call = [...state.calls].reverse().find((c) => c.bikeId === bike.id);
  const { runtime, sessionId } = useStudy();
  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  const report = useMemo(
    () =>
      occurrence.cause === "user-report"
        ? reportsFor(runtime.getScenario()).filter((r) => r.bikeId === bike.id).at(-1) ?? null
        : null,
    [occurrence.cause, runtime, bike.id],
  );

  return (
    <div className="flex flex-col gap-4" data-study-id="occurrence-actions">
      {call ? (
        <div className="flex flex-col gap-0.5 rounded-xl border border-border-button-default bg-background-primary-default p-4" data-study-id="field-call">
          <span className="text-body-medium text-text-primary">
            Chamado <span className="tabular-nums">{call.id}</span> · {CALL_STATUS_LABEL[call.status]}
          </span>
          <span className="text-body-2-regular text-text-secondary">
            {call.hypothesisTitle ? `Hipótese: ${call.hypothesisTitle}. ` : "Sem hipótese definida. "}
            Última posição às {call.positionTime}.
          </span>
        </div>
      ) : null}

      {report ? (
        <Link
          href={`/relatos/${report.id}${suffix}`}
          className="group flex items-center justify-between gap-4 rounded-xl border border-border-button-default bg-background-primary-default p-4 outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
          data-study-id="occurrence-report-link"
        >
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-body-medium text-text-primary">
              Relato <span className="tabular-nums">{report.id}</span> · {REPORT_STATUS_LABEL[reportStatus(report, state)]}
            </span>
            <span className="truncate text-body-2-regular text-text-secondary">{report.text}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-body-2-medium text-accent-ink">
            Ver relato
            <ChevronRightIcon className="size-4" aria-hidden />
          </span>
        </Link>
      ) : null}

      {current === "resolved" ? (
        <p className="text-body-2-regular text-text-secondary">Ocorrência resolvida. Nenhuma ação pendente.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {current === "new" ? (
            <Button size="small" leadingIcon={EyeIcon} onClick={() => {
                advance(bike.id, "acknowledged");
                sound.ui("tap");
              }} data-study-id="occurrence-acknowledge">
              Reconhecer
            </Button>
          ) : null}
          {canAdvance(current, "dispatched") ? (
            <Button
              size="small"
              variant={current === "acknowledged" ? "primary" : "secondary"}
              leadingIcon={ToolsIcon}
              onClick={() => setDispatchOpen(true)}
              data-study-id="occurrence-dispatch"
            >
              Abrir chamado
            </Button>
          ) : null}
          {canAdvance(current, "resolved") ? (
            <Button
              size="small"
              variant="secondary"
              leadingIcon={CheckDoubleIcon}
              onClick={() => {
                advance(bike.id, "resolved");
                sound.ui("success", { emphasis: "normal" });
                toast.success("Ocorrência resolvida", {
                  description: `${bike.label} saiu da fila de abertas. No mapa, a bicicleta segue marcada como "${CAUSE_LABEL[occurrence.cause].toLowerCase()}" até os dados dela mudarem.`,
                });
              }}
              data-study-id="occurrence-resolve"
            >
              Marcar como resolvida
            </Button>
          ) : null}
        </div>
      )}

      <RemoteActions bike={bike} />

      <DispatchModal bike={bike} defaultNote={report ? reportCallNote(report) : ""} isOpen={dispatchOpen} onOpenChange={setDispatchOpen} />
    </div>
  );
}
