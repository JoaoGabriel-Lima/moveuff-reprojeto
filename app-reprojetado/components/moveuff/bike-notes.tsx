"use client";

import { TrashIcon } from "@/components/foundations/icons";
import { useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Textarea } from "@/components/base/textarea/textarea";
import { toast } from "@/components/base/toast/toast";
import { scenarioDateTime } from "@/lib/moveuff/format";
import { SELF_OPERATOR } from "@/lib/moveuff/operations";
import type { StudyBikeSnapshot } from "@/lib/study/domain";
import { useOperations } from "./operations-provider";
import { useSound } from "./sound-provider";

export function BikeNotes({ bike, heading = true }: { bike: StudyBikeSnapshot;  heading?: boolean }) {
  const { state, addNote, deleteNote, restoreNote } = useOperations();
  const sound = useSound();
  const [text, setText] = useState("");
  const notes = state.notes
    .filter((n) => n.bikeId === bike.id && !n.deletedAtIso)
    .slice()
    .reverse();

  return (
    <section className="flex flex-col gap-2" data-study-id="bike-notes">
      <div className="flex flex-col gap-0.5">
        {heading ? (
          <h3 className="text-caption-1-semibold text-text-tertiary">
            Observações
          </h3>
        ) : null}
        <p className="text-body-2-regular text-text-secondary text-pretty">
          Visíveis para toda a equipe de operação e de manutenção.
        </p>
      </div>
      <Textarea
        aria-label={`Observação sobre a ${bike.label}`}
        value={text}
        onChange={setText}
        rows={2}
        maxLength={280}
        showCount
        placeholder="Ex.: costuma perder sinal perto do bloco G."
      />
      <div className="-mt-6 w-fit">
        <Button
          size="small"
          variant="secondary"
          disabled={text.trim().length === 0}
          onClick={() => {
            addNote(bike.id, text);
            sound.ui("success");
            setText("");
          }}
          data-study-id="bike-note-add"
        >
          Registrar observação
        </Button>
      </div>
      {notes.length === 0 ? (
        <p className="text-body-2-regular text-text-secondary">
          Nenhuma observação para esta bicicleta.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-separator-border">
          {notes.map((note) => (
            <li
              key={note.id}
              className="flex items-start gap-2 py-2 first:pt-1 last:pb-0"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-body-2-regular text-text-secondary">
                  <span className="text-body-2-medium text-text-primary">
                    {note.author}
                  </span>
                  <span aria-hidden> · </span>
                  <span className="tabular-nums">
                    {scenarioDateTime(note.atIso)}
                  </span>
                </span>
                <p className="text-pretty text-body-regular text-text-primary">
                  {note.text}
                </p>
              </div>
              {note.authorId === SELF_OPERATOR ? (
                <Button
                  variant="ghost"
                  size="small"
                  iconOnly
                  leadingIcon={TrashIcon}
                  aria-label="Excluir observação"
                  data-study-id={`bike-note-delete-${note.id}`}
                  onClick={() => {
                    deleteNote(note.id);
                    sound.ui("close");
                    toast.info("Observação excluída", {
                      duration: 8000,
                      actions: [
                        {
                          label: "Desfazer",
                          onClick: () => restoreNote(note.id),
                        },
                      ],
                    });
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
