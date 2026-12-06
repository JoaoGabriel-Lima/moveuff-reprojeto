"use client";

import { LockIcon } from "@/components/foundations/icons";
import { useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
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
import { Page, PageHeader, TableCard } from "@/components/moveuff/page-header";
import { useSound } from "@/components/moveuff/sound-provider";
import { StatusChip } from "@/components/moveuff/status-chip";
import { URGENCY_RULES, type UrgencyLevel } from "@/lib/moveuff/urgency";

type Filter = "all" | UrgencyLevel;

export default function RegrasPage() {
  const sound = useSound();
  const [filter, setFilter] = useState<Filter>("all");
  const rules = URGENCY_RULES.filter(
    (r) => filter === "all" || r.level === filter,
  );
  const count = (level: UrgencyLevel) =>
    URGENCY_RULES.filter((r) => r.level === level).length;

  return (
    <Page routeId="route-rules">
      <PageHeader
        title="Regras de alerta"
        description="O que faz uma bicicleta subir de nível: a condição, o limite e o nível."
        actions={
          <Button
            variant="secondary"
            leadingIcon={LockIcon}
            data-study-id="rules-edit"
            onClick={() => {
              sound.ui("error");
              toast.info("Você não tem permissão para editar as regras", {
                description: "Peça a alteração a quem administra o sistema.",
              });
            }}
          >
            Editar regras
          </Button>
        }
      />
      <TableCard
        toolbar={
          <SegmentedControl
            aria-label="Filtrar por nível"
            selectedKeys={[filter]}
            onSelectionChange={(keys) =>
              setFilter(([...keys][0] as Filter | undefined) ?? "all")
            }
          >
            <SegmentedControlItem id="all">
              Todas ({URGENCY_RULES.length})
            </SegmentedControlItem>
            <SegmentedControlItem id="crit">
              Crítico ({count("crit")})
            </SegmentedControlItem>
            <SegmentedControlItem id="warn">
              Atenção ({count("warn")})
            </SegmentedControlItem>
            <SegmentedControlItem id="info">
              Informativo ({count("info")})
            </SegmentedControlItem>
          </SegmentedControl>
        }
        footer={`${rules.length} de ${URGENCY_RULES.length} regras`}
      >
        <Table aria-label="Regras de alerta">
          <TableHeader>
            <TableColumn id="nome" isRowHeader>
              Critério
            </TableColumn>
            <TableColumn id="nivel">Nível</TableColumn>
            <TableColumn id="cond">Condição</TableColumn>
            <TableColumn id="lim">Limite</TableColumn>
          </TableHeader>
          <TableBody>
            {rules.map((rule) => (
              <TableRow key={rule.id} id={rule.id}>
                <TableCell>
                  <span className="text-body-medium text-text-primary">
                    {rule.name}
                  </span>
                </TableCell>
                <TableCell>
                  <StatusChip level={rule.level} />
                </TableCell>
                <TableCell>
                  <span className="text-pretty text-body-regular text-text-secondary">
                    {rule.condition}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="tabular-nums">{rule.threshold}</span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
    </Page>
  );
}
