"use client";

import { AlarmIcon, LockIcon, SpeedometerIcon, type IconComponent } from "@/components/foundations/icons";
import { useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { AlertDialog } from "@/components/base/modal/modal";
import { toast } from "@/components/base/toast/toast";
import {
  REMOTE_ACTION_LABEL,
  remoteEffects,
  type RemoteActionKind,
} from "@/lib/moveuff/operations";
import { scenarioClock } from "@/lib/moveuff/format";
import type { StudyBikeSnapshot } from "@/lib/study/domain";
import { useOperations } from "./operations-provider";
import { useSound } from "./sound-provider";

const ICON: Record<RemoteActionKind, IconComponent> = {
  lock: LockIcon,
  "assist-off": SpeedometerIcon,
  alarm: AlarmIcon,
};

const EFFECT_TEXT: Record<RemoteActionKind, string> = {
  lock: "A bicicleta fica travada e não pode ser destravada pelo usuário.",
  "assist-off":
    "O motor de assistência é desligado; a bicicleta segue utilizável sem ajuda.",
  alarm: "O alarme da bicicleta toca até ser desligado.",
};

const ORDER: RemoteActionKind[] = ["lock", "assist-off", "alarm"];

const SHORT: Record<RemoteActionKind, string> = {
  lock: "Travar",
  "assist-off": "Desligar assistência",
  alarm: "Alarme",
};

export function RemoteActions({ bike }: { bike: StudyBikeSnapshot }) {
  const { state, runCommand, cancelCommand } = useOperations();
  const sound = useSound();
  const [pending, setPending] = useState<RemoteActionKind | null>(null);
  const effects = remoteEffects(state, bike.id);
  const done: Record<RemoteActionKind, boolean> = {
    lock: effects.locked,
    "assist-off": effects.assistOff,
    alarm: effects.alarm,
  };
  const history = state.commands.filter((c) => c.bikeId === bike.id);
  const reachable = bike.communication === "normal";

  return (
    <section className="flex flex-col gap-2" data-study-id="remote-actions">
      <h3 className="flex items-center gap-2 text-caption-1-semibold text-text-tertiary">
        Ações remotas
      </h3>
      <div className="flex flex-wrap gap-2">
        {ORDER.map((kind) => (
          <Button
            key={kind}
            variant="secondary"
            size="small"
            leadingIcon={ICON[kind]}
            disabled={done[kind]}
            onClick={() => setPending(kind)}
            data-study-id={`remote-${kind}`}
          >
            {done[kind] ? `${SHORT[kind]} (feito)` : SHORT[kind]}
          </Button>
        ))}
      </div>
      {history.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {history.map((c) => (
            <li key={c.id} className="text-body-2-regular text-text-secondary">
              <span className="tabular-nums">{scenarioClock(c.atIso)}</span> ·{" "}
              {REMOTE_ACTION_LABEL[c.kind]} ·{" "}
              {c.status === "executed"
                ? "executado"
                : c.status === "canceled"
                  ? "cancelado"
                  : "em fila"}
              {c.status === "queued" ? (
                <>
                  {" · "}
                  <button
                    type="button"
                    className="cursor-pointer text-text-primary underline underline-offset-2 hover:no-underline"
                    onClick={() => {
                      cancelCommand(c.id, bike.id);
                      sound.ui("success");
                      toast.info(`${REMOTE_ACTION_LABEL[c.kind]}: cancelado`);
                    }}
                    data-study-id={`remote-cancel-${c.id}`}
                  >
                    Cancelar
                  </button>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <AlertDialog
        isOpen={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        variant="default"
        title={pending ? `${REMOTE_ACTION_LABEL[pending]}: ${bike.label}?` : ""}
        description={
          pending ? (
            <>
              {EFFECT_TEXT[pending]}{" "}
              {!reachable
                ? "Como a bicicleta não responde, o comando entra em fila."
                : ""}
            </>
          ) : undefined
        }
        confirmLabel="Confirmar"
        cancelLabel="Cancelar"
        onConfirm={() => {
          if (!pending) return;
          const result = runCommand(bike, pending);
          sound.ui(result === "executed" ? "success" : "warning");
          if (result === "executed")
            toast.success(
              `${REMOTE_ACTION_LABEL[pending]}: executado`,
            );
          else
            toast.info(`${REMOTE_ACTION_LABEL[pending]}: em fila`, {
              description: "A bicicleta não responde.",
            });
          setPending(null);
        }}
      />
    </section>
  );
}
