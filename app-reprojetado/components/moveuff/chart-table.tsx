"use client";

import { useEffect, useRef, useState } from "react";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from "@/components/base/table/table";
import { formatWatts } from "@/lib/moveuff/energy";
import { formatKWh } from "@/lib/moveuff/energy-history";
import type { ChartPoint, DailyBar } from "./energy-chart";
import type { StationLine } from "./fleet-energy-charts";

export type ChartMode = "chart" | "table";

export function ChartModeToggle({ value, onChange }: { value: ChartMode; onChange: (mode: ChartMode) => void }) {
  return (
    <SegmentedControl
      aria-label="Ver como"
      selectedKeys={[value]}
      onSelectionChange={(keys) => {
        const next = [...keys][0] as ChartMode | undefined;
        if (next) onChange(next);
      }}
    >
      <SegmentedControlItem id="chart">Gráfico</SegmentedControlItem>
      <SegmentedControlItem id="table">Tabela</SegmentedControlItem>
    </SegmentedControl>
  );
}

export interface ChartTableRow {
  id: string;
  cells: string[];
}

export function ChartTable({ label, columns, rows }: { label: string; columns: string[]; rows: ChartTableRow[] }) {
  const fade = useScrollFade();
  const scroller = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  useEffect(() => {
    setHeaderHeight(scroller.current?.querySelector("thead")?.getBoundingClientRect().height ?? 0);
  }, [columns]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border-button-default" data-study-id="chart-table">
      <div ref={scroller} onScroll={fade.onScroll} className="max-h-72 overflow-auto">
        <Table
          aria-label={label}
          size="sm"
          containerClassName="overflow-visible"
          className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-background-primary-default"
        >
          <TableHeader>
            {columns.map((column, i) => (
              <TableColumn key={column} id={column} isRowHeader={i === 0}>
                {column}
              </TableColumn>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id} id={row.id}>
                {row.cells.map((cell, i) => (
                  <TableCell key={columns[i]} className={i > 0 ? "tabular-nums" : "whitespace-nowrap"}>
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="pointer-events-none absolute inset-x-0 z-20" style={{ top: headerHeight }}>
        <ScrollFade progress={fade.progress} />
      </div>
    </div>
  );
}

export function powerTable(points: readonly ChartPoint[]): { columns: string[]; rows: ChartTableRow[] } {
  return {
    columns: ["Horário", "Gerado", "Esperado"],
    rows: points.map((p, i) => ({
      id: String(i),
      cells: [p.label, formatWatts(p.watts), p.expectedW === undefined ? "—" : formatWatts(p.expectedW)],
    })),
  };
}

export function dailyTable(days: readonly DailyBar[]): { columns: string[]; rows: ChartTableRow[] } {
  return {
    columns: ["Dia", "Gerado", "Esperado"],
    rows: days.map((d, i) => ({
      id: String(i),
      cells: [d.partial ? `${d.label} (até agora)` : d.label, formatKWh(d.kWh), formatKWh(d.expectedKWh)],
    })),
  };
}

export function ratioTable(
  lines: readonly StationLine[],
  axis: readonly { label: string }[],
  first: string,
): { columns: string[]; rows: ChartTableRow[] } {
  return {
    columns: [first, ...lines.map((l) => l.name)],
    rows: axis.map((point, i) => ({
      id: String(i),
      cells: [point.label, ...lines.map((l) => (l.values[i] === null ? "sem sol" : `${l.values[i]}%`))],
    })),
  };
}
