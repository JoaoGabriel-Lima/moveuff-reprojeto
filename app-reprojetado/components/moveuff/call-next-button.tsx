"use client";

import { ArrowRightIcon, CheckDoubleIcon } from "@/components/foundations/icons";
import { Button } from "@/components/base/buttons/button";
import type { CallStatus, FieldCall } from "@/lib/moveuff/operations";
import { useOperations } from "./operations-provider";
import { useSound } from "./sound-provider";

const NEXT: Partial<Record<CallStatus, { to: CallStatus; label: string; primary: boolean }>> = {
  open: { to: "enroute", label: "Marcar como a caminho", primary: true },
  enroute: { to: "done", label: "Concluir chamado", primary: false },
};

export function CallNextButton({ call, stopPropagation = false }: { call: FieldCall; stopPropagation?: boolean }) {
  const { advanceCall } = useOperations();
  const sound = useSound();
  const next = NEXT[call.status];
  if (!next) return <span className="text-body-2-regular text-text-tertiary">Sem ação</span>;
  return (
    <Button
      variant={next.primary ? "primary" : "secondary"}
      size="small"
      trailingIcon={next.to === "done" ? CheckDoubleIcon : ArrowRightIcon}
      data-study-id={`call-next-${call.id}`}
      onClick={(event) => {
        if (stopPropagation) event.stopPropagation();
        advanceCall(call.id, next.to);
        sound.ui(next.to === "done" ? "success" : "select");
      }}
    >
      {next.label}
    </Button>
  );
}
