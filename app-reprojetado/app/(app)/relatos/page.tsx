"use client";

import { ChevronRightIcon } from "@/components/foundations/icons";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { useOperations } from "@/components/moveuff/operations-provider";
import { EmptyState, Page, PageHeader, TableCard } from "@/components/moveuff/page-header";
import { ReportStatusChip } from "@/components/moveuff/report-status-chip";
import { SearchField } from "@/components/moveuff/search-field";
import { scenarioDateYearTime } from "@/lib/moveuff/format";
import {
  REPORT_CATEGORY_LABEL,
  REPORT_STATUS_LABEL,
  reportStatus,
  reportsFor,
  type ReportStatus,
} from "@/lib/moveuff/reports";
import { matchesSearch } from "@/lib/moveuff/search";
import { useStudy } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";

type StatusFilter = "all" | ReportStatus;

export default function RelatosPage() {
  const router = useRouter();
  const { runtime, sessionId } = useStudy();
  const { state } = useOperations();
  const { track } = useTelemetry();
  const suffix = sessionId ? `?studySession=${sessionId}` : "";
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");

  const reports = useMemo(() => reportsFor(runtime.getScenario()).reverse(), [runtime]);
  const rows = reports.map((r) => ({ report: r, status: reportStatus(r, state) }));
  const searched = rows.filter(({ report, status: s }) =>
    matchesSearch(query, [
      report.id,
      report.bikeId,
      report.userCode,
      report.text,
      REPORT_CATEGORY_LABEL[report.category],
      REPORT_STATUS_LABEL[s],
    ]),
  );
  const countOf = (s: StatusFilter) =>
    s === "all" ? searched.length : searched.filter((r) => r.status === s).length;
  const visible = searched.filter((r) => status === "all" || r.status === status);
  const newCount = rows.filter((r) => r.status === "new").length;
  const open = (id: string) => router.push(`/relatos/${id}${suffix}`);

  return (
    <Page routeId="route-reports">
      <PageHeader
        title="Relatos de usuários"
        description="Problemas que quem usa as bicicletas avisa pelo app, como pneu furado ou corrente frouxa, que nenhum sensor detecta."
      />
      {reports.length === 0 ? (
        <EmptyState title="Nenhum relato recebido.">
          Quando um usuário relatar um problema pelo app, ele aparece aqui e na fila da Operação.
        </EmptyState>
      ) : (
        <TableCard
          toolbar={
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <SegmentedControl
                aria-label="Filtrar relatos pelo status"
                selectedKeys={[status]}
                onSelectionChange={(keys) => {
                  const next = ([...keys][0] as StatusFilter | undefined) ?? "all";
                  setStatus(next);
                  track("filter_changed", "reports-filter-status", { filter: next });
                }}
              >
                <SegmentedControlItem id="all">Todos ({countOf("all")})</SegmentedControlItem>
                <SegmentedControlItem id="new">Novos ({countOf("new")})</SegmentedControlItem>
                <SegmentedControlItem id="forwarded">Encaminhados ({countOf("forwarded")})</SegmentedControlItem>
                <SegmentedControlItem id="archived">Arquivados ({countOf("archived")})</SegmentedControlItem>
              </SegmentedControl>
              <SearchField
                value={query}
                onChange={setQuery}
                aria-label="Buscar relato"
                placeholder="Placa, usuário ou trecho"
                studyId="reports-search"
              />
            </div>
          }
          footer={`${visible.length === reports.length ? reports.length : `${visible.length} de ${reports.length}`} ${reports.length === 1 ? "relato" : "relatos"}, ${newCount} ${newCount === 1 ? "novo" : "novos"}`}
        >
          {visible.length === 0 ? (
            <p className="px-4 py-8 text-center text-body-regular text-text-secondary">
              Nenhum relato com estes filtros.
            </p>
          ) : (
            <Table aria-label="Relatos de usuários" className="bui-table-interactive" onRowAction={(key) => open(String(key))}>
              <TableHeader>
                <TableColumn id="quando" isRowHeader>
                  Recebido em
                </TableColumn>
                <TableColumn id="bike">Bicicleta</TableColumn>
                <TableColumn id="problema">Problema</TableColumn>
                <TableColumn id="relato">Relato</TableColumn>
                <TableColumn id="status">Status</TableColumn>
                <TableColumn id="detalhes">
                  <span className="sr-only">Detalhes</span>
                </TableColumn>
              </TableHeader>
              <TableBody>
                {visible.map(({ report, status: s }) => (
                  <TableRow key={report.id} id={report.id}>
                    <TableCell>
                      <span className="whitespace-nowrap tabular-nums">{scenarioDateYearTime(report.atIso)}</span>
                    </TableCell>
                    <TableCell>
                      <span className="tabular-nums">{report.bikeId}</span>
                    </TableCell>
                    <TableCell>
                      <span className="whitespace-nowrap">{REPORT_CATEGORY_LABEL[report.category]}</span>
                    </TableCell>
                    <TableCell>
                      <span className="line-clamp-1 max-w-md text-text-secondary">{report.text}</span>
                    </TableCell>
                    <TableCell>
                      <ReportStatusChip status={s} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="small"
                          iconOnly
                          leadingIcon={ChevronRightIcon}
                          className="bg-transparent text-text-tertiary hover:bg-background-secondary-default hover:text-text-primary"
                          aria-label={`Abrir o relato ${report.id}`}
                          data-study-id={`report-open-${report.id}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            open(report.id);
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
    </Page>
  );
}
