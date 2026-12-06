import type { ReactNode } from "react";
import { CheckIcon } from "@/components/foundations/icons";
import { cx } from "@/utils/cx";

export type StepStatus = "done" | "current" | "upcoming" | "skipped";

export interface Step {
  id: string;
  label: string;
  status: StepStatus;
  detail?: ReactNode;
}

const STATUS_TEXT: Record<StepStatus, string> = {
  done: "concluída",
  current: "próxima",
  upcoming: "pendente",
  skipped: "sem registro",
};

function Dot({ status }: { status: StepStatus }) {
  return (
    <span
      aria-hidden
      className={cx(
        "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full",
        status === "done" && "bg-accent-line text-text-white",
        status === "current" &&
          "border-2 border-accent-line bg-background-primary-default",
        status === "upcoming" &&
          "border-2 border-border-button-default bg-background-primary-default",
        status === "skipped" &&
          "border-2 border-dashed border-border-button-hover bg-background-primary-default",
      )}
    >
      {status === "done" ? (
        <CheckIcon className="size-3.5" aria-hidden />
      ) : null}
      {status === "current" ? (
        <span className="size-2 rounded-full bg-accent-line" />
      ) : null}
    </span>
  );
}

export function VerticalStepper({
  steps,
  "aria-label": ariaLabel,
}: {
  steps: readonly Step[];
  "aria-label": string;
}) {
  return (
    <ol aria-label={ariaLabel} className="flex flex-col">
      {steps.map((step, index) => {
        const last = index === steps.length - 1;
        const nextReached =
          !last &&
          (steps[index + 1].status === "done" ||
            steps[index + 1].status === "skipped");
        return (
          <li
            key={step.id}
            className="relative flex gap-4 pb-6 last:pb-0"
            aria-current={step.status === "current" ? "step" : undefined}
          >
            {last ? null : (
              <span
                aria-hidden
                className={cx(
                  "absolute start-[11px] top-6 bottom-0 w-0.5 rounded-full",
                  nextReached ? "bg-accent-line" : "bg-separator-border",
                )}
              />
            )}
            <Dot status={step.status} />
            <span className="flex min-w-0 flex-col -mt-1">
              <span
                className={cx(
                  "text-body-medium",
                  step.status === "done" || step.status === "current"
                    ? "text-text-primary"
                    : "text-text-tertiary",
                )}
              >
                {step.label}
                <span className="sr-only">, {STATUS_TEXT[step.status]}</span>
              </span>
              {step.detail ? (
                <span className="text-body-2-regular text-text-secondary">
                  {step.detail}
                </span>
              ) : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
