"use client";

import { useMemo, useState } from "react";
import { ChevronRightIcon } from "@/components/foundations/icons";
import { Pagination } from "@/components/base/pagination/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { loanHistoryFor } from "@/lib/moveuff/loan";
import { filterLoans, type TripFilter } from "@/lib/moveuff/trip-filter";
import { tripSummaryOf } from "@/lib/moveuff/trips";
import type { StudyBikeSnapshot, StudyStation } from "@/lib/study/domain";
import { TableCard } from "./page-header";
import { TripFilterBar } from "./trip-filter-bar";

const PAGE_SIZE = 10;

export function LoanHistory({
  bike,
  stations,
  scenarioIso,
  filter,
  onFilterChange,
  onOpenTrip,
}: {
  bike: StudyBikeSnapshot;
  stations: readonly StudyStation[];
  scenarioIso: string;
  filter: TripFilter;
  onFilterChange: (next: TripFilter) => void;
  onOpenTrip: (tripId: string) => void;
}) {
  const dayIso = `${scenarioIso.slice(0, 10)}T15:00:00.000Z`;
  const bikeId = bike.id;
  const all = useMemo(
    () => loanHistoryFor({ id: bikeId }, stations),
    [bikeId, stations],
  );
  const rows = useMemo(
    () => filterLoans(all, filter).map((loan) => tripSummaryOf(loan, dayIso)),
    [all, filter, dayIso],
  );
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const changeFilter = (next: TripFilter) => {
    setPage(1);
    onFilterChange(next);
  };

  return (
    <section className="flex flex-col gap-2" data-study-id="loan-history">
      <h3 className="text-caption-1-semibold text-text-tertiary">
        Histórico de uso
      </h3>
      <TableCard
        toolbar={
          <TripFilterBar
            filter={filter}
            onChange={changeFilter}
            scenarioIso={scenarioIso}
            studyId="loan-history-filter"
          />
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="tabular-nums">
              {rows.length === 0
                ? "Nenhum uso com estes filtros."
                : `${rows.length} ${rows.length === 1 ? "uso" : "usos"} · mostrando ${(current - 1) * PAGE_SIZE + 1}–${Math.min(current * PAGE_SIZE, rows.length)}`}
            </span>
            <Pagination
              page={current}
              totalPages={totalPages}
              onChange={setPage}
              previousLabel="Anterior"
              nextLabel="Próxima"
              aria-label="Páginas do histórico"
            />
          </div>
        }
      >
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-body-regular text-text-secondary">
            Nenhum uso nesta faixa. Amplie os dias ou limpe os filtros.
          </p>
        ) : (
          <Table
            aria-label="Histórico de uso desta bicicleta"
            className="bui-table-interactive"
            onRowAction={(key) => onOpenTrip(String(key))}
          >
            <TableHeader>
              <TableColumn id="user" isRowHeader>
                Usuário
              </TableColumn>
              <TableColumn id="day">Dia</TableColumn>
              <TableColumn id="time">Horário</TableColumn>
              <TableColumn id="duration">Duração</TableColumn>
              <TableColumn id="route">Percurso</TableColumn>
              <TableColumn id="open">
                <span className="sr-only">Abrir trajeto</span>
              </TableColumn>
            </TableHeader>
            <TableBody>
              {visible.map((trip) => (
                <TableRow
                  key={trip.id}
                  id={trip.id}
                  data-study-id={`loan-history-${trip.id}`}
                >
                  <TableCell>
                    <span className="tabular-nums text-text-primary">
                      {trip.userCode}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">{trip.day}</span>
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">
                      {trip.startClock}–{trip.endClock}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="tabular-nums">{trip.durationMin} min</span>
                  </TableCell>
                  <TableCell>
                    {trip.fromStation} → {trip.toStation}
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center justify-end gap-1 text-accent-ink">
                      Ver trajeto
                      <ChevronRightIcon className="size-4" aria-hidden />
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableCard>
    </section>
  );
}
