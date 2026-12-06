"use client";

import { ChevronRightIcon, PlusIcon } from "@/components/foundations/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/base/buttons/button";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { CallNextButton } from "@/components/moveuff/call-next-button";
import { CallStatusChip } from "@/components/moveuff/call-status-chip";
import { DispatchModal } from "@/components/moveuff/dispatch-modal";
import { useOperations } from "@/components/moveuff/operations-provider";
import {
  EmptyState,
  Page,
  PageHeader,
  TableCard,
} from "@/components/moveuff/page-header";
import { scenarioDateTime } from "@/lib/moveuff/format";
import { useStudy } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { SearchField } from "@/components/moveuff/search-field";
import { CALL_STATUS_LABEL, type CallStatus } from "@/lib/moveuff/operations";
import { matchesSearch } from "@/lib/moveuff/search";

type StatusFilter = "all" | CallStatus;

export default function ChamadosPage() {
  const router = useRouter();
  const { sessionId } = useStudy();
  const { state } = useOperations();
  const { track } = useTelemetry();
  const [creating, setCreating] = useState(false);
  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  const calls = [...state.calls].reverse();
  const openCount = calls.filter((c) => c.status !== "done").length;
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const searched = calls.filter((c) =>
    matchesSearch(query, [
      c.id,
      c.bikeId,
      c.hypothesisTitle,
      c.note,
      c.author,
      CALL_STATUS_LABEL[c.status],
    ]),
  );
  const countOf = (s: StatusFilter) =>
    s === "all"
      ? searched.length
      : searched.filter((c) => c.status === s).length;
  const visible = searched.filter(
    (c) => status === "all" || c.status === status,
  );

  return (
    <Page routeId="route-calls">
      <PageHeader
        title="Chamados"
        description="Pedidos abertos para a equipe de manutenção em campo e em que pé cada um está."
        actions={
          <Button
            leadingIcon={PlusIcon}
            onClick={() => setCreating(true)}
            data-study-id="call-create"
          >
            Abrir chamado
          </Button>
        }
      />
      {calls.length === 0 ? (
        <EmptyState title="Nenhum chamado aberto.">
          Use {"“Abrir chamado”"} aqui em cima ou, numa bicicleta em atenção, o
          botão {"“Abrir chamado”"} da ocorrência.
        </EmptyState>
      ) : (
        <TableCard
          toolbar={
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <SegmentedControl
                aria-label="Filtrar chamados pelo status"
                selectedKeys={[status]}
                onSelectionChange={(keys) => {
                  const next =
                    ([...keys][0] as StatusFilter | undefined) ?? "all";
                  setStatus(next);
                  track("filter_changed", "calls-filter-status", {
                    filter: next,
                  });
                }}
              >
                <SegmentedControlItem id="all">
                  Todos ({countOf("all")})
                </SegmentedControlItem>
                <SegmentedControlItem id="open">
                  Abertos ({countOf("open")})
                </SegmentedControlItem>
                <SegmentedControlItem id="enroute">
                  A caminho ({countOf("enroute")})
                </SegmentedControlItem>
                <SegmentedControlItem id="done">
                  Concluídos ({countOf("done")})
                </SegmentedControlItem>
              </SegmentedControl>
              <SearchField
                value={query}
                onChange={setQuery}
                aria-label="Buscar chamado"
                placeholder="Chamado, placa ou motivo"
                studyId="calls-search"
              />
            </div>
          }
          footer={`${visible.length === calls.length ? calls.length : `${visible.length} de ${calls.length}`} ${calls.length === 1 ? "chamado" : "chamados"}, ${openCount} em andamento`}
        >
          {visible.length === 0 ? (
            <p className="px-4 py-8 text-center text-body-regular text-text-secondary">
              Nenhum chamado com estes filtros.
            </p>
          ) : (
            <Table
              aria-label="Chamados"
              className="bui-table-interactive"
              onRowAction={(key) =>
                router.push(`/chamados/${String(key)}${suffix}`)
              }
            >
              <TableHeader>
                <TableColumn id="id" isRowHeader>
                  Chamado
                </TableColumn>
                <TableColumn id="bike">Bicicleta</TableColumn>
                <TableColumn id="status">Status</TableColumn>
                <TableColumn id="motivo">Motivo</TableColumn>
                <TableColumn id="hora">Aberto em</TableColumn>
                <TableColumn id="acao">Próximo passo</TableColumn>
                <TableColumn id="detalhes">
                  <span className="sr-only">Detalhes</span>
                </TableColumn>
              </TableHeader>
              <TableBody>
                {visible.map((call) => (
                  <TableRow key={call.id} id={call.id}>
                    <TableCell>
                      <span className="tabular-nums">{call.id}</span>
                    </TableCell>
                    <TableCell>
                      <span className="tabular-nums">{call.bikeId}</span>
                    </TableCell>
                    <TableCell>
                      <CallStatusChip status={call.status} />
                    </TableCell>
                    <TableCell>
                      {call.hypothesisTitle ?? (call.note || "Sem hipótese")}
                    </TableCell>
                    <TableCell>
                      <span className="tabular-nums">
                        {scenarioDateTime(call.createdAtIso)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <CallNextButton call={call} stopPropagation />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="small"
                          iconOnly
                          leadingIcon={ChevronRightIcon}
                          className="bg-transparent text-text-tertiary hover:bg-background-secondary-default hover:text-text-primary"
                          aria-label={`Ver detalhes do chamado ${call.id}`}
                          data-study-id={`call-details-${call.id}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            router.push(`/chamados/${call.id}${suffix}`);
                          }}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableCard>
      )}
      <DispatchModal isOpen={creating} onOpenChange={setCreating} />
    </Page>
  );
}
