import type { ScenarioVersion, StudyTaskId } from "@/lib/study/domain";
import type { ControlState } from "@/lib/study/repository";

export const SCENARIO_PART: Record<ScenarioVersion, { part: string; title: string; detail: string }> = {
  "round-one-v1": { part: "Parte A", title: "Cenário da primeira rodada", detail: "3 bicicletas, mesmas tarefas. Comparável com a primeira rodada." },
  "fleet-demo": { part: "Parte B", title: "Cenário completo", detail: "15 bicicletas e quatro falhas. Observação qualitativa." },
};

export const TASK_LABEL: Record<StudyTaskId, string> = {
  T1: "Formar uma visão geral",
  T2: "Investigar a PWX2390",
  T3: "Priorizar com a frota completa",
};

interface EvidenceItem {
  label: string;
  done: (state: ControlState, seen: ReadonlySet<string>) => boolean;
}

const openedBike = (id: string) => (seen: ReadonlySet<string>) =>
  [`bike-card-${id}`, `route-bike-${id}`, `panel-bike-${id}`, `map-marker-${id}`, `fleet-row-${id}`].some((target) => seen.has(target));

const seenPrefix = (prefix: string) => (seen: ReadonlySet<string>) => Array.from(seen).some((target) => target.startsWith(prefix));

export const EVIDENCE_BY_SCENARIO: Record<ScenarioVersion, readonly EvidenceItem[]> = {
  "round-one-v1": [
    { label: "Tela de operação visitada", done: (state) => state.evidence.overviewVisited },
    { label: "Mapa visitado", done: (state) => state.evidence.mapVisited },
    { label: "Marcador da PWX2390 selecionado", done: (state) => state.evidence.pwxMarkerSelected },
    { label: "Detalhe da PWX2390 aberto", done: (state) => state.evidence.pwxDetailsVisited },
    { label: "Bateria exibida", done: (state) => state.evidence.batteryDisplayed },
    { label: "Comunicação exibida", done: (state) => state.evidence.communicationDisplayed },
    { label: "Registro de eventos visitado", done: (state) => state.evidence.logsVisited },
    { label: "Perda de comunicação aberta", done: (state) => state.evidence.communicationLossOpened },
  ],
  "fleet-demo": [
    { label: "Abriu a PWX2390 (sem comunicação)", done: (_, seen) => openedBike("PWX2390")(seen) },
    { label: "Abriu a WRT1J76 (hidrogênio)", done: (_, seen) => openedBike("WRT1J76")(seen) },
    { label: "Abriu uma ocorrência em atenção", done: (_, seen) => openedBike("HJK3E90")(seen) || openedBike("QTD9A12")(seen) },
    { label: "Abriu o relato da UYI4K09", done: (_, seen) => openedBike("UYI4K09")(seen) || seenPrefix("report-open-")(seen) },
    { label: "Usou as contagens", done: (_, seen) => seenPrefix("count-")(seen) },
    { label: "Viu as causas possíveis", done: (_, seen) => seen.has("occurrence-hypotheses") },
    { label: "Abriu o encaminhamento", done: (_, seen) => seen.has("occurrence-dispatch") || seen.has("dispatch-form") },
    { label: "Enviou um chamado", done: (_, seen) => seen.has("dispatch-submit") },
  ],
};
