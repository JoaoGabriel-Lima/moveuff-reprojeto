"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { SortDescriptor } from "react-aria-components";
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
import { CauseIcon } from "@/components/moveuff/cause-icon";
import { DataAge } from "@/components/moveuff/data-age";
import {
  EmptyState,
  Page,
  PageHeader,
  TableCard,
} from "@/components/moveuff/page-header";
import { sortLabel } from "@/components/moveuff/sort-label";
import { SignalBars } from "@/components/moveuff/signal-bars";
import { SearchField } from "@/components/moveuff/search-field";
import { StatusChip } from "@/components/moveuff/status-chip";
import { matchesSearch } from "@/lib/moveuff/search";
import {
  CAUSE_LABEL,
  causeOf,
  levelOf,
  type FleetLevel,
} from "@/lib/moveuff/fleet-state";
import { readingAgeMs } from "@/lib/moveuff/format";
import { useStudy, useStudySnapshot } from "@/providers/study-provider";
import { useTelemetry } from "@/providers/telemetry-provider";

type Filter = "all" | "attention" | "normal";
const RANK: Record<FleetLevel, number> = {
  crit: 0,
  offline: 1,
  warn: 2,
  info: 3,
  ok: 4,
};

export default function FrotaPage() {
  const router = useRouter();
  const snapshot = useStudySnapshot();
  const { sessionId } = useStudy();
  const { track } = useTelemetry();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortDescriptor>({
    column: "estado",
    direction: "ascending",
  });
  const suffix = sessionId ? `?studySession=${sessionId}` : "";

  const rows = useMemo(() => {
    const visible = snapshot.bikes.filter((b) => {
      const level = levelOf(b);
      if (!matchesSearch(query, [b.label, CAUSE_LABEL[causeOf(b)]]))
        return false;
      if (filter === "attention") return level !== "ok" && level !== "info";
      if (filter === "normal") return level === "ok" || level === "info";
      return true;
    });
    const value = (b: (typeof visible)[number]): number | string => {
      switch (sort.column) {
        case "placa":
          return b.label;
        case "bateria":
          return b.batteryPercent;
        case "leitura":
          return (
            readingAgeMs(b.lastReadingScenarioTime, snapshot.scenarioTime) ??
            Number.MAX_SAFE_INTEGER
          );
        default:
          return RANK[levelOf(b)];
      }
    };
    const dir = sort.direction === "descending" ? -1 : 1;
    return [...visible].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      return (
        (typeof va === "string"
          ? va.localeCompare(vb as string)
          : (va as number) - (vb as number)) * dir ||
        a.label.localeCompare(b.label)
      );
    });
  }, [filter, query, sort, snapshot]);

  return (
    <Page routeId="route-fleet">
      <PageHeader
        title="Frota"
        description="Todas as bicicletas e o que cada uma precisa agora. Clique em uma linha para abrir a bicicleta."
      />
      <TableCard
        toolbar={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <SegmentedControl
              aria-label="Filtrar a frota"
              selectedKeys={[filter]}
              onSelectionChange={(keys) => {
                const next = ([...keys][0] as Filter | undefined) ?? "all";
                setFilter(next);
                track("filter_changed", "fleet-filter", { filter: next });
              }}
            >
              <SegmentedControlItem id="all">Todas</SegmentedControlItem>
              <SegmentedControlItem id="attention">
                Em atenção
              </SegmentedControlItem>
              <SegmentedControlItem id="normal">Normais</SegmentedControlItem>
            </SegmentedControl>
            <SearchField
              value={query}
              onChange={setQuery}
              aria-label="Buscar bicicleta pela placa ou pelo motivo"
              placeholder="Placa ou motivo, ex.: PWX"
              studyId="fleet-search"
            />
          </div>
        }
        footer={`${rows.length} de ${snapshot.bikes.length} bicicletas`}
      >
        {rows.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title={
                query
                  ? `Nenhuma bicicleta com “${query.trim()}”.`
                  : "Nenhuma bicicleta neste filtro."
              }
            />
          </div>
        ) : (
          <Table
            aria-label="Frota"
            className="bui-table-interactive"
            sortDescriptor={sort}
            onSortChange={setSort}
            onRowAction={(key) => {
              track("semantic_click", `fleet-row-${String(key)}`, {
                source: "fleet",
              });
              router.push(`/bicicleta/${String(key)}${suffix}`);
            }}
          >
            <TableHeader>
              <TableColumn id="placa" isRowHeader allowsSorting>
                {sortLabel("Placa")}
              </TableColumn>
              <TableColumn id="estado" allowsSorting>
                {sortLabel("Estado")}
              </TableColumn>
              <TableColumn id="motivo">Motivo</TableColumn>
              <TableColumn id="bateria" allowsSorting>
                {sortLabel("Bateria")}
              </TableColumn>
              <TableColumn id="leitura" allowsSorting>
                {sortLabel("Última leitura")}
              </TableColumn>
              <TableColumn id="comunicacao">Sinal</TableColumn>
            </TableHeader>
            <TableBody>
              {rows.map((bike) => (
                <TableRow
                  key={bike.id}
                  id={bike.id}
                  data-study-id={`fleet-row-${bike.id}`}
                >
                  <TableCell>
                    <span className="text-body-medium tabular-nums text-text-primary">
                      {bike.label}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusChip level={levelOf(bike)} />
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2 text-body-regular text-text-secondary">
                      <CauseIcon cause={causeOf(bike)} className="size-4" />
                      {CAUSE_LABEL[causeOf(bike)]}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">{bike.batteryPercent}%</span>
                  </TableCell>
                  <TableCell>
                    <DataAge
                      ageMs={readingAgeMs(
                        bike.lastReadingScenarioTime,
                        snapshot.scenarioTime,
                      )}
                    />
                  </TableCell>
                  <TableCell>
                    <SignalBars
                      communication={bike.communication}
                      showLabel
                      className="text-body-regular text-text-secondary"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </Page>
  );
}
