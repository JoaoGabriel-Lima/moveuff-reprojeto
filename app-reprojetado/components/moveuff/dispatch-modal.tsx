"use client";

import { ToolsIcon } from "@/components/foundations/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { Radio, RadioGroup } from "@/components/base/radio/radio";
import { Select, SelectItem } from "@/components/base/select/select";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import { CAUSE_LABEL, causeOf, levelOf } from "@/lib/moveuff/fleet-state";
import { buildOccurrence } from "@/lib/moveuff/occurrence";
import { canAdvance, stateOf } from "@/lib/moveuff/operations";
import type { StudyBikeSnapshot } from "@/lib/study/domain";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { CopyButton } from "./copy-button";
import { useOperations } from "./operations-provider";
import { useSound } from "./sound-provider";

const NONE = "__none__";
const TONE_PREFIX = { for: "A favor", against: "Contra", neutral: "Sem comparação" } as const;

export function DispatchModal({
  bike,
  defaultNote = "",
  isOpen,
  onOpenChange,
}: {
  bike?: StudyBikeSnapshot;
  defaultNote?: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { dispatchCall, state } = useOperations();
  const { runtime } = useStudy();
  const snapshot = useStudySnapshot();
  const sound = useSound();
  const wasOpen = useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpen.current) sound.ui("open");
    wasOpen.current = isOpen;
  }, [isOpen, sound]);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [choice, setChoice] = useState<string>(NONE);
  const [note, setNote] = useState(defaultNote);

  const occurrenceOf = (candidate: StudyBikeSnapshot) =>
    buildOccurrence(candidate, {
      bikes: snapshot.bikes,
      stations: snapshot.stations,
      events: runtime.getBikeEvents(candidate.id),
      scenarioIso: snapshot.scenarioTime,
    });

  const options = useMemo(() => {
    if (bike) return [];
    return snapshot.bikes
      .filter((b) => canAdvance(stateOf(state, b.id), "dispatched"))
      .map((b) => ({ bike: b, level: levelOf(b) }))
      .sort((a, b) => Number(b.level !== "ok") - Number(a.level !== "ok"));
  }, [bike, snapshot.bikes, state]);

  const target = bike ?? options.find((o) => o.bike.id === pickedId)?.bike ?? options[0]?.bike ?? null;
  const occurrence = target ? occurrenceOf(target) : null;
  const hypotheses = occurrence?.hypotheses ?? [];
  const hypothesis = hypotheses.find((h) => h.id === choice) ?? null;
  const faultCode = target?.faultCode;
  const evidence = [
    ...(faultCode ? [`Código do controlador: ${faultCode.code}, ${faultCode.description.toLowerCase()}.`] : []),
    ...(hypothesis ? hypothesis.evidence.map((e) => `${TONE_PREFIX[e.tone]}: ${e.text}`) : []),
  ];
  const needsReason = !occurrence;
  const canSubmit = target !== null && (!needsReason || note.trim().length > 0);

  const position = target ? `${target.geoPosition.lat.toFixed(4)}, ${target.geoPosition.lng.toFixed(4)}` : "";
  const submit = (close: () => void) => {
    if (!target || !canSubmit) return;
    dispatchCall({
      bikeId: target.id,
      occurrenceId: occurrence?.id ?? null,
      hypothesisId: hypothesis?.id ?? null,
      hypothesisTitle: hypothesis?.title ?? null,
      evidence,
      position: target.geoPosition,
      positionTime: target.lastReadingScenarioTime,
      note: note.trim(),
    });
    sound.ui("success", { emphasis: "normal" });
    toast.success("Chamado aberto", { description: `A equipe de manutenção foi avisada sobre a ${target.label}.` });
    setChoice(NONE);
    setNote("");
    setPickedId(null);
    close();
  };

  return (
    <Modal isOpen={isOpen} onOpenChange={onOpenChange} size="lg" aria-label="Abrir chamado para a equipe de manutenção">
      {({ close }) => (
        <>
          <ModalHeader
            title="Abrir chamado"
            description="Pedido para a equipe de manutenção em campo. Ela recebe a bicicleta, a última posição e o que você anexar aqui."
          />
          <ModalBody>
            {!bike && options.length === 0 ? (
              <p className="text-body-regular text-text-secondary">Todas as bicicletas já têm chamado aberto ou ocorrência resolvida.</p>
            ) : (
              <div className="flex flex-col gap-6" data-study-id="dispatch-form">
                {bike ? null : (
                  <Select
                    label="Bicicleta"
                    selectedKey={target?.id}
                    onSelectionChange={(key) => {
                      setPickedId(String(key));
                      setChoice(NONE);
                    }}
                    data-study-id="dispatch-bike"
                  >
                    {options.map(({ bike: b, level }) => (
                      <SelectItem key={b.id} id={b.id}>
                        {b.label}
                        {level !== "ok" ? ` · ${CAUSE_LABEL[causeOf(b)]}` : ""}
                      </SelectItem>
                    ))}
                  </Select>
                )}

                {target ? (
                  <dl className="flex flex-col gap-4">
                    {bike ? (
                      <div className="flex flex-col gap-0.5">
                        <dt className="text-caption-1-semibold text-text-tertiary">Bicicleta</dt>
                        <dd className="text-body-medium tabular-nums text-text-primary">{target.label}</dd>
                      </div>
                    ) : null}
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-caption-1-semibold text-text-tertiary">Última posição conhecida</dt>
                      <dd className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-medium text-text-primary">
                        <span className="whitespace-nowrap tabular-nums">{position}</span>
                        <span className="whitespace-nowrap text-text-secondary">às {target.lastReadingScenarioTime}</span>
                        <CopyButton value={position} label="coordenadas">
                          Copiar
                        </CopyButton>
                      </dd>
                    </div>
                  </dl>
                ) : null}

                {hypotheses.length > 0 ? (
                  <RadioGroup
                    aria-label="Hipótese de causa"
                    value={choice}
                    onChange={setChoice}
                    className="gap-4"
                    data-study-id="dispatch-hypothesis"
                  >
                    <span className="text-caption-1-semibold text-text-tertiary">Hipótese que motiva o chamado</span>
                    {hypotheses.map((h) => (
                      <Radio key={h.id} value={h.id}>
                        {h.title}
                      </Radio>
                    ))}
                    <Radio value={NONE}>Ainda não sei a causa</Radio>
                  </RadioGroup>
                ) : null}

                {evidence.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-caption-1-semibold text-text-tertiary">Evidências anexadas ao chamado</span>
                    <ul className="flex flex-col gap-1">
                      {evidence.map((text) => (
                        <li key={text} className="text-body-2-regular text-text-secondary">
                          {text}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <Textarea
                  label={needsReason ? "Motivo do chamado" : "Instruções para a equipe (opcional)"}
                  value={note}
                  onChange={setNote}
                  rows={3}
                  maxLength={280}
                  showCount
                  placeholder={needsReason ? "Ex.: pneu furado, informado por um usuário." : "Ex.: começar pela estação mais próxima."}
                />
              </div>
            )}
          </ModalBody>
          <ModalFooter>
            <Button variant="secondary" onClick={close}>
              Cancelar
            </Button>
            <Button leadingIcon={ToolsIcon} disabled={!canSubmit} onClick={() => submit(close)} data-study-id="dispatch-submit">
              Abrir chamado
            </Button>
          </ModalFooter>
        </>
      )}
    </Modal>
  );
}
