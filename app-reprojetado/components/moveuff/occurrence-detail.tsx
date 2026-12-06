"use client";

import { ChevronDownIcon, HelpCircleIcon } from "@/components/foundations/icons";
import { useState, type ReactNode } from "react";
import { Accordion, AccordionItem } from "@/components/base/accordion/accordion";
import { Button } from "@/components/base/buttons/button";
import { ProgressBar } from "@/components/base/progress/progress";
import { CAUSE_LABEL, type FleetLevel } from "@/lib/moveuff/fleet-state";
import { formatAge, scenarioClock } from "@/lib/moveuff/format";
import type { LogEntry } from "@/lib/moveuff/operations";
import {
  OCCURRENCE_STATES,
  OCCURRENCE_STATE_LABEL,
  type Hypothesis,
  type Occurrence,
} from "@/lib/moveuff/occurrence";
import type { OperationalEvent } from "@/lib/study/domain";
import { cx } from "@/utils/cx";
import { StateIcon } from "./state-icons";

const LABEL = "text-caption-1-semibold text-text-tertiary";
const TIMELINE_PREVIEW = 3;

const EVENT_LEVEL: Record<OperationalEvent["severity"], FleetLevel> = {
  info: "info",
  warning: "warn",
  critical: "crit",
};
const EVENT_TONE: Record<FleetLevel, string> = {
  ok: "text-state-ok",
  warn: "text-state-warn",
  crit: "text-state-crit",
  info: "text-state-info",
  offline: "text-state-offline",
};

export interface TimelineItem {
  id: string;
  time: string;
  level: FleetLevel;
  title: string;
  description: string;
}

export function mergeTimeline(
  events: readonly OperationalEvent[],
  log: readonly LogEntry[],
): TimelineItem[] {
  const fromEvents: TimelineItem[] = events.map((e) => ({
    id: e.id,
    time: e.scenarioTime,
    level: EVENT_LEVEL[e.severity],
    title: e.title,
    description: e.description,
  }));
  const fromLog: TimelineItem[] = log.map((l) => ({
    id: l.id,
    time: scenarioClock(l.atIso),
    level: "info",
    title: l.title,
    description: l.description,
  }));
  return [...fromLog.slice().reverse(), ...fromEvents]
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.time.localeCompare(a.item.time) || a.index - b.index)
    .map(({ item }) => item);
}

function evidenceBalance(hypothesis: Hypothesis): string {
  const count = (tone: "for" | "against" | "neutral") => hypothesis.evidence.filter((e) => e.tone === tone).length;
  const parts: string[] = [];
  if (count("for") > 0) parts.push(`${count("for")} a favor`);
  if (count("against") > 0) parts.push(`${count("against")} contra`);
  if (parts.length === 0) return "Sem dados para comparar";
  if (count("neutral") > 0) parts.push(`${count("neutral")} sem comparação`);
  return parts.join(" · ");
}

function HypothesisRow({ hypothesis }: { hypothesis: Hypothesis }) {
  return (
    <details className="group">
      <summary
        className={cx(
          "flex cursor-pointer list-none items-center gap-4 rounded-lg px-2 py-2 outline-none transition-colors duration-150 ease-out [&::-webkit-details-marker]:hidden",
          "hover:bg-row-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring",
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-pretty text-body-2-medium text-text-primary">{hypothesis.title}</span>
          <span className="text-body-2-regular text-text-secondary">{evidenceBalance(hypothesis)}</span>
        </span>
        <ChevronDownIcon
          aria-hidden
          className="size-4 shrink-0 text-foreground-icon-tertiary transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <ul className="mx-2 mt-1 mb-2 flex flex-col gap-2 border-s-2 border-separator-border ps-4">
        {hypothesis.evidence.map((item) => (
          <li key={item.text} className="text-pretty text-body-2-regular text-text-secondary">
            <span className="font-medium text-text-primary">
              {item.tone === "for" ? "A favor" : item.tone === "against" ? "Contra" : "Sem comparação"}:{" "}
            </span>
            {item.text}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Timeline({ items }: { items: TimelineItem[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, TIMELINE_PREVIEW);
  return (
    <div className="flex flex-col gap-4" data-study-id="occurrence-timeline">
      <ol className="flex flex-col gap-2">
        {shown.map((item) => (
          <li key={item.id} className="flex gap-4">
            <span className="w-11 shrink-0 text-body-2-regular tabular-nums text-text-secondary">{item.time}</span>
            <StateIcon level={item.level} className={cx("mt-0.5 size-3.5 shrink-0", EVENT_TONE[item.level])} />
            <span className="flex min-w-0 flex-col">
              <span className="text-body-2-medium text-text-primary">{item.title}</span>
              {all ? <span className="text-pretty text-body-2-regular text-text-secondary">{item.description}</span> : null}
            </span>
          </li>
        ))}
      </ol>
      {items.length > TIMELINE_PREVIEW ? (
        <div>
          <Button variant="ghost" size="small" onClick={() => setAll((v) => !v)}>
            {all ? "Mostrar menos" : `Ver os ${items.length} registros`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function OccurrenceDetail({
  occurrence,
  current,
  log,
  actions,
  facts,
}: {
  occurrence: Occurrence;
  current: Occurrence["state"];
  log: readonly LogEntry[];
  actions?: ReactNode;
  facts?: ReactNode;
}) {
  const timeline = mergeTimeline(occurrence.timeline, log);
  const step = OCCURRENCE_STATES.indexOf(current) + 1;
  const last = timeline[0];
  const isCommunication = occurrence.cause.startsWith("comm-");

  const timing = isCommunication
    ? [
        occurrence.readingAgeMs !== null ? `Última leitura ${lower(formatAge(occurrence.readingAgeMs))}` : null,
        occurrence.sinceTime ? `problema desde ${occurrence.sinceTime}` : null,
      ]
    : [occurrence.sinceTime ? `Desde ${occurrence.sinceTime}` : null];
  const timingText = timing.filter(Boolean).join(" · ");

  return (
    <section
      aria-label={`Ocorrência ${occurrence.id}`}
      data-study-id="occurrence-anatomy"
      className="flex flex-col gap-4 rounded-2xl border border-border-button-default bg-background-secondary-default p-4"
    >
      <div className="flex flex-col gap-2" data-study-id="occurrence-state">
        <div className="flex items-center justify-between gap-2">
          <span className={cx(LABEL, "min-w-0 truncate")}>
            <span className="sr-only">Ocorrência </span>
            {occurrence.id}
            <span className="ms-2 font-normal tabular-nums" aria-hidden>
              · Etapa {step}/{OCCURRENCE_STATES.length}
            </span>
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-md bg-accent-tint px-2 py-0.5 text-body-2-medium text-accent-ink">
            {OCCURRENCE_STATE_LABEL[current]}
          </span>
        </div>
        <ProgressBar
          aria-label="Andamento da ocorrência"
          size="sm"
          minValue={0}
          maxValue={OCCURRENCE_STATES.length}
          value={step}
          valueLabel={`${OCCURRENCE_STATE_LABEL[current]}, etapa ${step} de ${OCCURRENCE_STATES.length}`}
        />
      </div>

      <div className="flex flex-col gap-1" data-study-id="occurrence-observed">
        <h3 className="text-pretty text-body-medium text-text-primary">{CAUSE_LABEL[occurrence.cause]}</h3>
        {timingText ? <p className="text-body-2-regular tabular-nums text-text-secondary">{timingText}</p> : null}
        {occurrence.observed ? (
          <p className="text-pretty text-body-2-regular text-text-secondary">{occurrence.observed}</p>
        ) : null}
      </div>

      {actions}

      {facts}

      <div className="flex flex-col gap-2" data-study-id="occurrence-unknown">
        <h3 className={LABEL}>O que não se sabe</h3>
        <ul className="flex flex-wrap gap-2">
          {occurrence.unknown.map((item) => (
            <li
              key={item}
              className="inline-flex items-center gap-2 rounded-full border border-border-button-default bg-background-primary-default py-1 pe-2 ps-2 text-body-2-regular text-text-primary"
            >
              <HelpCircleIcon className="size-3.5 shrink-0 text-foreground-icon-tertiary" aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <Accordion className="-mx-1 -mb-2">
        {occurrence.hypotheses.length > 0 ? (
          <AccordionItem
            id="causas"
            title="Causas possíveis"
            description={`${occurrence.hypotheses.length} hipóteses, com evidência a favor e contra`}
          >
            <div
              className="flex flex-col gap-0.5 rounded-xl border border-border-button-default bg-background-primary-default p-1"
              data-study-id="occurrence-hypotheses"
            >
              {occurrence.hypotheses.map((hypothesis) => (
                <HypothesisRow key={hypothesis.id} hypothesis={hypothesis} />
              ))}
            </div>
          </AccordionItem>
        ) : null}
        <AccordionItem
          id="linha-do-tempo"
          title="Linha do tempo"
          description={
            last ? `${timeline.length} ${timeline.length === 1 ? "registro" : "registros"} · último às ${last.time}` : undefined
          }
        >
          <Timeline items={timeline} />
        </AccordionItem>
      </Accordion>
    </section>
  );
}
