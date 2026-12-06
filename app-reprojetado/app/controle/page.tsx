"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Input } from "@/components/base/input/input";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import {
  CheckIcon,
  CopyIcon,
  EyeIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  TimerIcon,
  UndoIcon,
  WifiOffIcon,
  type IconComponent,
} from "@/components/foundations/icons";
import { TASKS_BY_SCENARIO, type ScenarioVersion, type StudyTaskId } from "@/lib/study/domain";
import type { ControlState, TaskRunRecord } from "@/lib/study/repository";
import { cx } from "@/utils/cx";
import { EVIDENCE_BY_SCENARIO, SCENARIO_PART, TASK_LABEL } from "./evidence";

const SESSION_STORAGE_KEY = "moveuff-control-session";
type TaskAction = "start" | "pause" | "resume" | "complete" | "cancel";

function formatDuration(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}` : `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function formatAge(milliseconds: number | null) {
  if (milliseconds === null) return "aguardando";
  if (milliseconds < 1_000) return "agora";
  return `há ${formatDuration(milliseconds)}`;
}

const SESSION_STATUS: Record<ControlState["session"]["status"], { label: string; tone: Tone }> = {
  running: { label: "Em andamento", tone: "ok" },
  paused: { label: "Pausada", tone: "warn" },
  closing: { label: "Encerrando", tone: "warn" },
  ended: { label: "Encerrada", tone: "offline" },
};

const TASK_STATUS: Record<TaskRunRecord["status"], { label: string; tone: Tone }> = {
  running: { label: "em andamento", tone: "ok" },
  paused: { label: "pausada", tone: "warn" },
  completed: { label: "concluída", tone: "info" },
  cancelled: { label: "cancelada", tone: "offline" },
};

class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...options, headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) }, cache: "no-store" });
  const result = (await response.json().catch(() => ({}))) as T & { message?: string };
  if (!response.ok) throw new RequestError(result.message || "Não foi possível concluir a operação.", response.status);
  return result;
}

const participantLink = (sessionId: string) => `${window.location.origin}/entrar?studySession=${sessionId}`;

export default function ControlPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [state, setState] = useState<ControlState | null>(null);
  const [participantCode, setParticipantCode] = useState("");
  const [scenario, setScenario] = useState<ScenarioVersion>("round-one-v1");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [reachable, setReachable] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    const stored = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (stored) setSessionId(stored);
  }, []);

  const loadState = useCallback(async (clearError = true) => {
    if (!sessionId) return;
    try {
      const next = await requestJson<ControlState>(`/api/study/control/sessions/${sessionId}/state`);
      setState(next);
      setReachable(next.storageStatus === "online");
      if (clearError) setError(null);
    } catch (loadError) {
      if (loadError instanceof RequestError && loadError.status === 404) {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
        setSessionId(null);
        setState(null);
        return;
      }
      setReachable(false);
      setError(loadError instanceof Error ? loadError.message : "Estado indisponível.");
    }
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    void loadState();
    const timer = window.setInterval(loadState, 1_000);
    return () => window.clearInterval(timer);
  }, [loadState, sessionId]);

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    let actionError: string | null = null;
    try {
      await action();
    } catch (caught) {
      actionError = caught instanceof Error ? caught.message : fallback;
    } finally {
      await loadState(!actionError);
      if (actionError) setError(actionError);
      setBusy(false);
    }
  };

  const copyLink = async (id: string) => {
    try {
      await navigator.clipboard.writeText(participantLink(id));
      setCopied(true);
    } catch {
      setError("O navegador não deixou copiar. Copie o link mostrado na tela.");
    }
  };

  const createSession = async (code: string, scenarioVersion: ScenarioVersion) => {
    setBusy(true);
    setError(null);
    try {
      const result = await requestJson<{ session: { id: string } }>("/api/study/control/sessions", {
        method: "POST",
        body: JSON.stringify({ participantCode: code, scenarioVersion, consentConfirmed: true }),
      });
      window.localStorage.setItem(SESSION_STORAGE_KEY, result.session.id);
      setState(null);
      setCopied(false);
      setSessionId(result.session.id);
      await copyLink(result.session.id);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Não foi possível criar a sessão.");
    } finally {
      setBusy(false);
    }
  };

  const changeSession = (action: "pause" | "resume" | "end") =>
    run(() => requestJson(`/api/study/control/sessions/${sessionId}`, { method: "PATCH", body: JSON.stringify({ action }) }), "Não foi possível alterar a sessão.");

  const changeTask = (taskId: StudyTaskId, action: TaskAction) => {
    if (action === "cancel" && !cancelReason.trim()) {
      setError("Escreva o motivo para cancelar a tarefa.");
      return;
    }
    return run(async () => {
      await requestJson(`/api/study/control/sessions/${sessionId}/tasks`, { method: "POST", body: JSON.stringify({ taskId, action, reason: action === "cancel" ? cancelReason : null }) });
      setCancelReason("");
    }, "Não foi possível alterar a tarefa.");
  };

  const addAnnotation = (kind: string, customNote?: string) =>
    run(async () => {
      await requestJson(`/api/study/control/sessions/${sessionId}/annotations`, { method: "POST", body: JSON.stringify({ kind, note: customNote?.trim() || null }) });
      setNote("");
    }, "Não foi possível registrar a anotação.");

  const clearLocalSession = () => {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    setSessionId(null);
    setState(null);
    setCopied(false);
    setCancelReason("");
    setNote("");
    setError(null);
  };

  const seen = useMemo(() => new Set(state?.seenTargetIds ?? []), [state?.seenTargetIds]);
  const codeIsValid = /^P\d{2,3}$/.test(participantCode);

  return (
    <main className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-separator-border pb-5">
        <div className="flex flex-col gap-1">
          <p className="text-caption-1-semibold text-text-tertiary">MoveUFF · condução da entrevista</p>
          <h1 className="text-title-2-medium text-text-primary">Controle da sessão</h1>
          <p className="text-body-regular text-text-secondary">Só para o pesquisador. Não compartilhe esta tela.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone={reachable ? "ok" : "crit"} icon={reachable ? undefined : WifiOffIcon}>{reachable ? "Armazenamento online" : "Armazenamento instável"}</Pill>
          <Pill tone="offline">build {process.env.NEXT_PUBLIC_STUDY_BUILD || "dev-local"}</Pill>
        </div>
      </header>

      {!sessionId ? (
        <Card className="grid gap-8 lg:grid-cols-[1fr_400px]">
          <div className="flex flex-col gap-3">
            <h2 className="text-title-3-semibold text-text-primary">Nova sessão</h2>
            <p className="max-w-2xl text-body-regular text-text-secondary">
              Cada parte da entrevista é uma sessão própria, com o seu cenário. Crie a Parte A, conduza as tarefas, encerre e então crie a Parte B com o mesmo código.
            </p>
            <ol className="mt-2 grid gap-2 text-body-regular text-text-secondary sm:grid-cols-2">
              <li>1. Conversa inicial sem a interface</li>
              <li>2. Consentimento confirmado</li>
              <li>3. Criar a sessão e enviar o link</li>
              <li>4. Iniciar cada tarefa ao enunciá-la</li>
            </ol>
          </div>
          <form
            className="flex flex-col gap-5 rounded-2xl bg-background-secondary-default p-5"
            onSubmit={(event) => {
              event.preventDefault();
              void createSession(participantCode, scenario);
            }}
          >
            <Input label="Código do participante" value={participantCode} onChange={(value) => setParticipantCode(value.toUpperCase().trim())} placeholder="P03" />
            <div className="flex flex-col gap-2">
              <span className="text-body-medium text-text-primary">Cenário</span>
              <SegmentedControl
                aria-label="Cenário da sessão"
                selectedKeys={[scenario]}
                onSelectionChange={(keys) => {
                  const next = Array.from(keys)[0];
                  if (next === "round-one-v1" || next === "fleet-demo") setScenario(next);
                }}
              >
                <SegmentedControlItem id="round-one-v1">Parte A</SegmentedControlItem>
                <SegmentedControlItem id="fleet-demo">Parte B</SegmentedControlItem>
              </SegmentedControl>
              <p className="text-body-2-regular text-text-secondary">{SCENARIO_PART[scenario].title}. {SCENARIO_PART[scenario].detail}</p>
            </div>
            <Checkbox isSelected={consentConfirmed} onChange={setConsentConfirmed}>
              Consentimento para o registro das interações obtido
            </Checkbox>
            <Button type="submit" leadingIcon={PlayIcon} disabled={!consentConfirmed || !codeIsValid || busy}>
              {busy ? "Criando…" : "Criar sessão e copiar link"}
            </Button>
          </form>
        </Card>
      ) : null}

      {sessionId && state ? (
        <SessionView
          state={state}
          seen={seen}
          busy={busy}
          copied={copied}
          cancelReason={cancelReason}
          note={note}
          onCancelReason={setCancelReason}
          onNote={setNote}
          onCopy={() => void copyLink(state.session.id)}
          onSession={(action) => void changeSession(action)}
          onTask={(taskId, action) => void changeTask(taskId, action)}
          onAnnotation={(kind, text) => void addAnnotation(kind, text)}
          onClear={clearLocalSession}
          onNextPart={() => void createSession(state.session.participantCode, "fleet-demo")}
        />
      ) : null}

      {sessionId && !state ? <Card><p className="text-body-regular text-text-secondary">Carregando a sessão…</p></Card> : null}

      {error ? (
        <div role="alert" className="sticky bottom-4 flex items-center justify-between gap-3 rounded-xl bg-state-crit-soft px-4 py-3 text-body-medium text-state-crit">
          {error}
          <Button variant="ghost" size="small" onClick={() => setError(null)}>Fechar</Button>
        </div>
      ) : null}
    </main>
  );
}

interface SessionViewProps {
  state: ControlState;
  seen: ReadonlySet<string>;
  busy: boolean;
  copied: boolean;
  cancelReason: string;
  note: string;
  onCancelReason: (value: string) => void;
  onNote: (value: string) => void;
  onCopy: () => void;
  onSession: (action: "pause" | "resume" | "end") => void;
  onTask: (taskId: StudyTaskId, action: TaskAction) => void;
  onAnnotation: (kind: string, note?: string) => void;
  onClear: () => void;
  onNextPart: () => void;
}

function SessionView({ state, seen, busy, copied, cancelReason, note, onCancelReason, onNote, onCopy, onSession, onTask, onAnnotation, onClear, onNextPart }: SessionViewProps) {
  const { session } = state;
  const part = SCENARIO_PART[session.scenarioVersion];
  const status = SESSION_STATUS[session.status];
  const activeTask = state.activeTask;
  const timerTask = activeTask ?? state.taskRuns.at(-1) ?? null;
  const lastRunOf = (taskId: StudyTaskId) => state.taskRuns.filter((task) => task.taskId === taskId).at(-1) ?? null;
  const taskOfRun = new Map(state.taskRuns.map((task) => [task.id, task.taskId]));
  const evidence = EVIDENCE_BY_SCENARIO[session.scenarioVersion].map((item) => ({ label: item.label, done: item.done(state, seen) }));
  const ended = session.status === "ended";
  const unsent = state.counters.pendingEventCount + state.counters.pendingPointerChunkCount;

  return (
    <>
      <Card className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="info">{part.part}</Pill>
              <Pill tone={status.tone}>{status.label}</Pill>
            </div>
            <h2 className="text-title-2-medium text-text-primary">{session.participantCode} · {part.title}</h2>
            <p className="text-body-regular text-text-secondary">{part.detail}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" leadingIcon={copied ? CheckIcon : CopyIcon} onClick={onCopy}>{copied ? "Link copiado" : "Copiar link"}</Button>
            {session.status === "running" ? <Button variant="secondary" leadingIcon={PauseIcon} onClick={() => onSession("pause")} disabled={busy}>Pausar</Button> : null}
            {session.status === "paused" ? <Button leadingIcon={PlayIcon} onClick={() => onSession("resume")} disabled={busy}>Retomar</Button> : null}
            {!ended && session.status !== "closing" ? (
              <Button variant="danger" onClick={() => onSession("end")} disabled={busy || Boolean(activeTask)} title={activeTask ? "Conclua ou cancele a tarefa ativa antes de encerrar." : undefined}>
                {activeTask ? "Finalize a tarefa" : "Encerrar sessão"}
              </Button>
            ) : null}
          </div>
        </div>
        <code className="block overflow-x-auto rounded-xl bg-background-secondary-default px-3 py-2 text-body-2-regular text-text-secondary">{participantLink(session.id)}</code>
        {ended ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-background-secondary-default p-4">
            <p className="text-body-regular text-text-secondary">
              {session.scenarioVersion === "round-one-v1"
                ? "Parte A encerrada. A Parte B é uma sessão nova, no cenário completo, com o mesmo código."
                : "Sessão encerrada. Os dados ficam guardados mesmo depois de limpar o painel."}
            </p>
            <div className="flex flex-wrap gap-2">
              {session.scenarioVersion === "round-one-v1" ? <Button leadingIcon={PlusIcon} onClick={onNextPart} disabled={busy}>Criar Parte B e copiar link</Button> : null}
              <Button variant="secondary" leadingIcon={UndoIcon} onClick={onClear}>Nova sessão</Button>
            </div>
          </div>
        ) : null}
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Fact label="Tela atual">{state.counters.currentRoute ?? "aguardando"}</Fact>
          <Fact label="Último alvo">{state.counters.latestTargetId ?? "aguardando"}</Fact>
          <Fact label="Último evento">{formatAge(state.counters.latestEventAgeMs)}</Fact>
          <Fact label="Fila no navegador">{unsent === 0 ? "vazia" : `${unsent} pendente${unsent > 1 ? "s" : ""}`}</Fact>
        </dl>
      </Card>

      <section className="grid gap-4 md:grid-cols-3">
        <Timer label="Sessão" value={formatDuration(state.timers.sessionActiveMs)} detail="sem contar pausas" icon={TimerIcon} />
        <Timer label="Tarefa" value={formatDuration(state.timers.taskActiveMs)} detail={timerTask ? `${timerTask.taskId} · ${TASK_STATUS[timerTask.status].label}` : "nenhuma iniciada"} icon={TimerIcon} />
        <Timer label="Interface visível" value={formatDuration(state.timers.interfaceActiveMs)} detail="informado pelo navegador do participante" icon={EyeIcon} />
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Card className="flex flex-col gap-4">
          <CardTitle title="Tarefas" hint="Uma por vez. Inicie ao enunciar e conclua quando a pessoa decidir." />
          <div className="grid gap-3 md:grid-cols-2">
            {TASKS_BY_SCENARIO[session.scenarioVersion].map((taskId) => (
              <TaskCard key={taskId} taskId={taskId} run={lastRunOf(taskId)} activeTask={activeTask} busy={busy || session.status !== "running"} onAction={onTask} />
            ))}
          </div>
          {activeTask ? <Input label="Motivo, se for cancelar" value={cancelReason} onChange={onCancelReason} maxLength={500} placeholder="Ex.: interrupção técnica" /> : null}
        </Card>

        <Card className="flex flex-col gap-4">
          <CardTitle title="Anotações" hint="Sem nomes nem dados pessoais." />
          <div className="flex flex-wrap gap-2">
            {[["help_requested", "Ajuda solicitada"], ["help_offered", "Ajuda oferecida"], ["technical_interruption", "Interrupção técnica"], ["decision_verbalized", "Decisão verbalizada"], ["completed_without_help", "Concluiu sem ajuda"]].map(([kind, label]) => (
              <Button key={kind} variant="secondary" size="small" onClick={() => onAnnotation(kind)} disabled={ended}>{label}</Button>
            ))}
          </div>
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (note.trim()) onAnnotation("observer_note", note);
            }}
          >
            <div className="min-w-0 flex-1"><Input label="Nota curta" value={note} onChange={onNote} maxLength={500} placeholder="O que vale lembrar deste momento" /></div>
            <Button type="submit" disabled={!note.trim() || ended}>Salvar</Button>
          </form>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <CardTitle title="Percurso" hint="Descreve o caminho. Não é nota." />
          <ul className="grid gap-2 sm:grid-cols-2">
            {evidence.map((item) => (
              <li key={item.label} className={cx("flex items-center gap-3 rounded-xl px-3 py-2 text-body-regular", item.done ? "bg-state-ok-soft text-state-ok" : "bg-background-secondary-default text-text-secondary")}>
                <span className={cx("flex size-5 shrink-0 items-center justify-center rounded-full", item.done ? "bg-state-ok text-white" : "border border-border-button-default")}>
                  {item.done ? <CheckIcon className="size-3" aria-hidden /> : null}
                </span>
                {item.label}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="flex flex-col gap-4">
          <CardTitle title="Navegador do participante" hint="Último sinal de cada aba aberta com o link." />
          {state.presence.length ? (
            <ul className="flex flex-col gap-3">
              {state.presence.map((presence) => {
                const stale = Date.now() - Date.parse(presence.lastSeenAt) > 5_000;
                const label = ended ? "encerrado" : stale ? "sem sinal" : presence.visibility === "visible" ? "ativo" : "aba oculta";
                const tone: Tone = label === "ativo" ? "ok" : label === "sem sinal" ? "crit" : "offline";
                return (
                  <li key={presence.clientInstanceId} className="flex flex-col gap-2 rounded-xl bg-background-secondary-default p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-body-medium text-text-primary">{presence.route}</span>
                      <Pill tone={tone}>{label}</Pill>
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-body-2-regular text-text-secondary">
                      <span>Bicicleta: {presence.selectedBikeId ?? "nenhuma"}</span>
                      <span>Tela: {presence.viewportWidth}×{presence.viewportHeight}</span>
                      <span>Fila: {presence.pendingEventCount + presence.pendingPointerChunkCount}</span>
                      <span>Visto às {new Date(presence.lastSeenAt).toLocaleTimeString("pt-BR")}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl bg-background-secondary-default p-4 text-body-regular text-text-secondary">Aguardando o participante abrir o link.</p>
          )}
        </Card>
      </section>

      <Card className="flex flex-col gap-4">
        <CardTitle title="Contadores" hint={`Primeira interação: ${state.derivedMetrics.interaction.timeToFirstInteractionMs === null ? "aguardando" : formatDuration(state.derivedMetrics.interaction.timeToFirstInteractionMs)}`} />
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-6">
          {([
            ["Telas visitadas", state.counters.routesVisitedTotal],
            ["Telas distintas", state.counters.distinctRoutes],
            ["Cliques em alvos", state.counters.semanticClicks],
            ["Cliques sem alvo", state.counters.unclassifiedClicks],
            ["Bicicletas abertas", state.counters.bikesOpened],
            ["Buscas", state.counters.searches],
            ["Filtros", state.counters.filtersChanged],
            ["Seleções no mapa", state.counters.markerSelections],
            ["Arrastos no mapa", state.counters.mapPans],
            ["Zooms", state.counters.mapZooms],
            ["Eventos do registro", state.counters.logsOpened],
            ["Tentativas de ação", state.counters.actionAttempts],
            ["Amostras do ponteiro", state.counters.pointerSamples],
            ["Erros no navegador", state.counters.clientErrors],
            ["Não enviados no fim", state.derivedMetrics.unsentAtClose],
          ] as const).map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1 rounded-xl bg-background-secondary-default p-3">
              <dt className="text-body-2-regular text-text-secondary">{label}</dt>
              <dd className="text-title-3-semibold tabular-nums text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <CardTitle title="Ponteiro recente" hint={`${state.derivedMetrics.pointer.sampleCount} amostras. Não indica para onde a pessoa olhava.`} />
          <div className="relative h-48 overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default">
            {state.pointerSamples.map((sample, index) => (
              <span
                key={`${sample.dtMs}-${index}`}
                className="absolute size-2 rounded-full bg-accent-500"
                style={{ left: `${sample.xNormalized * 100}%`, top: `${sample.yNormalized * 100}%`, opacity: 0.2 + (index / Math.max(1, state.pointerSamples.length)) * 0.8 }}
                title={sample.targetId ?? sample.route}
              />
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-4">
          <CardTitle title="Eventos recentes" hint="Os 20 mais recentes." />
          {state.recentEvents.length ? (
            <ul className="flex flex-col divide-y divide-separator-border">
              {state.recentEvents.map((event) => (
                <li key={event.eventId} className="grid gap-1 py-2 text-body-2-regular sm:grid-cols-[72px_150px_1fr]">
                  <span className="tabular-nums text-text-tertiary">{new Date(event.serverReceivedAt).toLocaleTimeString("pt-BR")}</span>
                  <span className="text-text-primary">{event.kind}</span>
                  <span className="truncate text-text-secondary">
                    {event.targetId ?? "sem alvo"} · {event.taskRunId ? taskOfRun.get(event.taskRunId) ?? "tarefa" : "fora de tarefa"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-regular text-text-secondary">Aguardando interações.</p>
          )}
        </Card>
      </section>
    </>
  );
}

type Tone = "ok" | "warn" | "crit" | "info" | "offline";

const TONE: Record<Tone, string> = {
  ok: "bg-state-ok-soft text-state-ok",
  warn: "bg-state-warn-soft text-state-warn",
  crit: "bg-state-crit-soft text-state-crit",
  info: "bg-state-info-soft text-state-info",
  offline: "bg-state-offline-soft text-state-offline",
};

function Pill({ tone, icon: Icon, children }: Readonly<{ tone: Tone; icon?: IconComponent; children: ReactNode }>) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-body-2-medium whitespace-nowrap", TONE[tone])}>
      {Icon ? <Icon className="size-3.5" aria-hidden /> : null}
      {children}
    </span>
  );
}

function Card({ className, children }: Readonly<{ className?: string; children: ReactNode }>) {
  return <section className={cx("rounded-3xl border border-border-button-default bg-background-primary-default p-5", className)}>{children}</section>;
}

function CardTitle({ title, hint }: Readonly<{ title: string; hint: string }>) {
  return (
    <div className="flex flex-col gap-0.5">
      <h3 className="text-headline-medium text-text-primary">{title}</h3>
      <p className="text-body-2-regular text-text-secondary">{hint}</p>
    </div>
  );
}

function Fact({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-body-2-regular text-text-tertiary">{label}</dt>
      <dd className="truncate text-body-medium text-text-primary">{children}</dd>
    </div>
  );
}

function Timer({ label, value, detail, icon: Icon }: Readonly<{ label: string; value: string; detail: string; icon: IconComponent }>) {
  return (
    <Card className="flex flex-col gap-2">
      <span className="flex items-center gap-2 text-body-2-medium text-text-secondary"><Icon className="size-4 text-foreground-icon-tertiary" aria-hidden />{label}</span>
      <span className="text-title-1-medium tabular-nums text-text-primary">{value}</span>
      <span className="text-body-2-regular text-text-tertiary">{detail}</span>
    </Card>
  );
}

function TaskCard({ taskId, run, activeTask, busy, onAction }: Readonly<{ taskId: StudyTaskId; run: TaskRunRecord | null; activeTask: TaskRunRecord | null; busy: boolean; onAction: (taskId: StudyTaskId, action: TaskAction) => void }>) {
  const isActive = activeTask?.taskId === taskId;
  const canStart = !run || run.status === "cancelled";
  const status = run ? TASK_STATUS[run.status] : null;
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-background-secondary-default p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-caption-1-semibold text-text-tertiary">{taskId}</span>
          <span className="text-body-medium text-text-primary">{TASK_LABEL[taskId]}</span>
        </div>
        {status ? <Pill tone={status.tone}>{status.label}</Pill> : <Pill tone="offline">não iniciada</Pill>}
      </div>
      <div className="flex flex-wrap gap-2">
        {canStart ? <Button size="small" leadingIcon={PlayIcon} onClick={() => onAction(taskId, "start")} disabled={busy || Boolean(activeTask)}>{run ? "Iniciar de novo" : "Iniciar"}</Button> : null}
        {isActive && run?.status === "running" ? <Button size="small" variant="secondary" leadingIcon={PauseIcon} onClick={() => onAction(taskId, "pause")} disabled={busy}>Pausar</Button> : null}
        {isActive && run?.status === "paused" ? <Button size="small" leadingIcon={PlayIcon} onClick={() => onAction(taskId, "resume")} disabled={busy}>Retomar</Button> : null}
        {isActive ? <Button size="small" leadingIcon={CheckIcon} onClick={() => onAction(taskId, "complete")} disabled={busy}>Concluir</Button> : null}
        {isActive ? <Button size="small" variant="ghost" onClick={() => onAction(taskId, "cancel")} disabled={busy}>Cancelar</Button> : null}
      </div>
    </div>
  );
}
