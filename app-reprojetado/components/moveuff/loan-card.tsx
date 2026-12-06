"use client";

import { RouteIcon, SendIcon } from "@/components/foundations/icons";
import Link from "next/link";
import { Button } from "@/components/base/buttons/button";
import type { Loan } from "@/lib/moveuff/loan";
import type { StudyBikeSnapshot } from "@/lib/study/domain";
import { useStudy } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";

export function LoanCard({
  bike,
  loan,
  onOpenTrip,
}: {
  bike: StudyBikeSnapshot;
  loan: Loan | null;
  onOpenTrip?: () => void;
}) {
  const { track } = useTelemetry();
  const { sessionId } = useStudy();
  const messageHref = `/mensagens?${sessionId ? `studySession=${sessionId}&` : ""}bike=${bike.id}`;
  return (
    <section
      className="flex flex-col gap-4 rounded-2xl border border-border-button-default bg-background-primary-default p-4"
      data-study-id="loan-card"
    >
      <h3 className="flex items-center gap-2 text-caption-1-semibold text-text-tertiary">
        Uso atual
      </h3>
      {loan ? (
        <>
          <dl className="grid grid-cols-3 gap-4">
            <div className="flex flex-col gap-0.5">
              <dt className="text-body-2-regular text-text-secondary">
                Usuário
              </dt>
              <dd className="text-body-medium tabular-nums text-text-primary">
                {loan.userCode}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-body-2-regular text-text-secondary">
                Retirada
              </dt>
              <dd className="text-body-medium tabular-nums text-text-primary">
                há {loan.sinceMinutes} min
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-body-2-regular text-text-secondary">
                Usos anteriores
              </dt>
              <dd className="text-body-medium tabular-nums text-text-primary">
                {loan.priorUses}
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2">
            {onOpenTrip ? (
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RouteIcon}
                onClick={onOpenTrip}
                data-study-id="loan-open-trip"
              >
                Ver trajeto ao vivo
              </Button>
            ) : null}
            <Link
              href={messageHref}
              data-study-id="loan-notify"
              onClick={() =>
                track("action_attempted", "loan-notify", {
                  bikeId: bike.id,
                  action: "open_user_message",
                })
              }
            >
              <Button variant="secondary" size="small" leadingIcon={SendIcon}>
                Enviar mensagem ao usuário
              </Button>
            </Link>
          </div>
        </>
      ) : (
        <p className="text-body-regular text-text-secondary">
          Na doca, sem uso em andamento.
        </p>
      )}
    </section>
  );
}
