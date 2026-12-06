"use client";

import { SendIcon } from "@/components/foundations/icons";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Radio, RadioGroup } from "@/components/base/radio/radio";
import { Select, SelectItem } from "@/components/base/select/select";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import { useOperations } from "@/components/moveuff/operations-provider";
import { useSound } from "@/components/moveuff/sound-provider";
import {
  EmptyState,
  Page,
  PageHeader,
  TableCard,
} from "@/components/moveuff/page-header";
import { SearchField } from "@/components/moveuff/search-field";
import { Pagination } from "@/components/base/pagination/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import {
  CAUSE_LABEL,
  causeOf,
  levelOf,
  type FleetCause,
} from "@/lib/moveuff/fleet-state";
import { scenarioFullDateTime } from "@/lib/moveuff/format";
import { cx } from "@/utils/cx";
import { matchesSearch } from "@/lib/moveuff/search";
import type { UserMessage } from "@/lib/moveuff/operations";
import { loanFor } from "@/lib/moveuff/loan";
import { useStudySnapshot } from "@/providers/study-provider";

const TEMPLATES: ReadonlyArray<{ id: string; label: string; text: string }> = [
  {
    id: "return",
    label: "Pedir a devolução",
    text: "A bicicleta está há muito tempo em uso. Por favor, devolva-a em uma estação.",
  },
  {
    id: "battery",
    label: "Bateria baixa",
    text: "A bateria da bicicleta está acabando. Procure uma estação de recarga.",
  },
  {
    id: "area",
    label: "Fora da área",
    text: "Você saiu da área de operação. Volte para a área do campus, por favor.",
  },
  {
    id: "comm",
    label: "Perdemos o sinal",
    text: "Estamos com dificuldade de acompanhar a bicicleta. Se estiver tudo bem, siga normalmente; se precisar de ajuda, avise pelo app.",
  },
  { id: "custom", label: "Outra mensagem", text: "" },
];

function templateFor(cause: FleetCause): string {
  if (cause === "battery-low") return "battery";
  if (cause === "out-of-area") return "area";
  if (cause === "long-use" || cause === "long-idle") return "return";
  if (cause.startsWith("comm-")) return "comm";
  return "custom";
}

export default function MensagensPage() {
  const snapshot = useStudySnapshot();
  const { state, sendMessage } = useOperations();
  const sound = useSound();
  const loans = snapshot.bikes
    .map((bike) => ({ bike, loan: loanFor(bike, snapshot.stations) }))
    .filter(
      (
        x,
      ): x is {
        bike: (typeof snapshot.bikes)[number];
        loan: NonNullable<ReturnType<typeof loanFor>>;
      } => x.loan !== null,
    );

  const [bikeId, setBikeId] = useState<string | null>(null);
  const [template, setTemplate] = useState("return");
  const [text, setText] = useState(TEMPLATES[0].text);
  const chosen = loans.find((x) => x.bike.id === (bikeId ?? loans[0]?.bike.id));

  const applied = useRef(false);
  useEffect(() => {
    if (applied.current) return;
    const wanted = new URLSearchParams(window.location.search).get("bike");
    if (!wanted) {
      applied.current = true;
      return;
    }
    const target = loans.find((x) => x.bike.id === wanted);
    if (!target) return;
    applied.current = true;
    const id = templateFor(causeOf(target.bike));
    setBikeId(wanted);
    setTemplate(id);
    setText(TEMPLATES.find((t) => t.id === id)?.text ?? "");
  }, [loans]);

  return (
    <Page routeId="route-messages">
      <PageHeader
        title="Mensagens ao usuário"
        description="Avisos pelo app a quem está com uma bicicleta."
      />
      {loans.length === 0 || !chosen ? (
        <EmptyState title="Nenhuma bicicleta em uso agora.">
          Só dá para enviar mensagem a quem está com uma bicicleta em uso.
        </EmptyState>
      ) : (
        <section
          className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-6"
          data-study-id="message-form"
        >
          <Select
            label="Destinatário"
            selectedKey={chosen.bike.id}
            onSelectionChange={(key) => setBikeId(String(key))}
          >
            {loans.map(({ bike, loan }) => (
              <SelectItem key={bike.id} id={bike.id}>
                {loan.userCode} · bicicleta {bike.label}
              </SelectItem>
            ))}
          </Select>
          {levelOf(chosen.bike) !== "ok" ? (
            <p className="text-body-2-regular text-text-secondary">
              Motivo do contato: bicicleta{" "}
              <span className="tabular-nums">{chosen.bike.label}</span> com{" "}
              {CAUSE_LABEL[causeOf(chosen.bike)].toLowerCase()}.
            </p>
          ) : null}
          <RadioGroup
            aria-label="Modelo de mensagem"
            value={template}
            onChange={(id) => {
              setTemplate(id);
              setText(TEMPLATES.find((t) => t.id === id)?.text ?? "");
            }}
            className="gap-4"
          >
            {TEMPLATES.map((t) => (
              <Radio key={t.id} value={t.id}>
                {t.label}
              </Radio>
            ))}
          </RadioGroup>
          <Textarea
            label="Mensagem"
            value={text}
            onChange={setText}
            rows={3}
            maxLength={280}
            showCount
          />
          <div className="-mt-6">
            <Button
              size="small"
              leadingIcon={SendIcon}
              disabled={text.trim().length === 0}
              data-study-id="message-send"
              onClick={() => {
                sendMessage(chosen.bike.id, chosen.loan.userCode, text);
                sound.ui("success");
                toast.success("Mensagem enviada", {
                  description: `Para ${chosen.loan.userCode}: “${text.trim()}”`,
                });
              }}
            >
              Enviar pelo app
            </Button>
          </div>
        </section>
      )}

      <SentMessages
        messages={state.messages}
        scenarioIso={snapshot.scenarioTime}
      />
    </Page>
  );
}

const PAGE_SIZE = 10;

function SentMessages({
  messages,
  scenarioIso,
}: {
  messages: readonly UserMessage[];
  scenarioIso: string;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const all = [...messages].reverse();
  const rows = all.filter((m) =>
    matchesSearch(query, [m.userCode, m.bikeId, m.text]),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="flex flex-col gap-2" data-study-id="messages-sent">
      <h2 className="text-caption-1-semibold text-text-tertiary">Enviadas</h2>
      {all.length === 0 ? (
        <p className="text-body-regular text-text-secondary">
          Nenhuma mensagem enviada nesta sessão.
        </p>
      ) : (
        <TableCard
          toolbar={
            <>
              <span className="text-body-2-regular tabular-nums text-text-secondary">
                {rows.length === all.length
                  ? `${all.length} ${all.length === 1 ? "mensagem" : "mensagens"}`
                  : `${rows.length} de ${all.length} mensagens`}
              </span>
              <SearchField
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  setPage(1);
                }}
                aria-label="Buscar nas mensagens enviadas"
                placeholder="Usuário, placa ou trecho"
                studyId="messages-search"
              />
            </>
          }
          footer={
            totalPages > 1 ? (
              <div className="flex justify-end">
                <Pagination
                  page={current}
                  totalPages={totalPages}
                  onChange={setPage}
                  previousLabel="Anterior"
                  nextLabel="Próxima"
                  aria-label="Páginas das mensagens"
                />
              </div>
            ) : undefined
          }
        >
          {rows.length === 0 ? (
            <p className="px-4 py-8 text-center text-body-regular text-text-secondary">
              Nenhuma mensagem com “{query.trim()}”.
            </p>
          ) : (
            <Table
              aria-label="Mensagens enviadas"
              className="bui-table-interactive"
              onRowAction={(key) => toggle(String(key))}
            >
              <TableHeader>
                <TableColumn id="quando" isRowHeader>
                  Quando
                </TableColumn>
                <TableColumn id="para">Para</TableColumn>
                <TableColumn id="texto">Mensagem</TableColumn>
              </TableHeader>
              <TableBody>
                {visible.map((m) => {
                  const expanded = open.has(m.id);
                  return (
                    <TableRow key={m.id} id={m.id}>
                      <TableCell>
                        <span className="whitespace-nowrap tabular-nums">
                          {scenarioFullDateTime(m.atIso)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="whitespace-nowrap tabular-nums">
                          <span className="text-text-primary">
                            {m.userCode}
                          </span>
                          <span className="text-text-tertiary">
                            {" "}
                            · {m.bikeId}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <span
                          className={cx(
                            "block max-w-[52ch] text-text-secondary",
                            expanded
                              ? "text-pretty whitespace-normal"
                              : "truncate",
                          )}
                          title={expanded ? undefined : m.text}
                        >
                          {m.text}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TableCard>
      )}
    </section>
  );
}
