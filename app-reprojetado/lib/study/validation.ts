import { z } from "zod";
import { SCENARIO_VERSIONS, STUDY_TASK_IDS } from "./domain";
import { studyEventSchema, pointerChunkSchema } from "./event-schema";

export const sessionIdSchema = z.string().uuid();
export const scenarioVersionSchema = z.enum(SCENARIO_VERSIONS);

export const createSessionSchema = z
  .object({
    participantCode: z
      .string()
      .trim()
      .regex(/^P\d{2,3}$/i, "Use um código como P01"),
    scenarioVersion: scenarioVersionSchema,
    consentConfirmed: z.literal(true),
  })
  .strict();

export const sessionActionSchema = z
  .object({
    action: z.enum(["pause", "resume", "end"]),
  })
  .strict();

export const taskActionSchema = z
  .object({
    taskId: z.enum(STUDY_TASK_IDS),
    action: z.enum(["start", "pause", "resume", "complete", "cancel"]),
    reason: z.string().trim().max(500).nullable().optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.action === "cancel" && !value.reason) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "reason is required when cancelling a task",
      });
    }
  });

export const annotationSchema = z
  .object({
    kind: z.enum([
      "help_requested",
      "help_offered",
      "technical_interruption",
      "decision_verbalized",
      "completed_without_help",
      "observer_note",
    ]),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const eventBatchSchema = z
  .object({
    events: z.array(z.unknown()).min(0).max(50),
  })
  .strict();

export const pointerBatchSchema = z
  .object({
    chunks: z.array(z.unknown()).min(0).max(10),
  })
  .strict();

function itemId(item: unknown, key: string) {
  if (!item || typeof item !== "object") return null;
  const value = (item as Record<string, unknown>)[key];
  return typeof value === "string" ? value : null;
}

export function splitValidItems<T extends z.ZodTypeAny>(items: readonly unknown[], schema: T, idKey: string) {
  const valid: z.infer<T>[] = [];
  const rejected: string[] = [];
  for (const item of items) {
    const result = schema.safeParse(item);
    if (result.success) valid.push(result.data);
    else {
      const id = itemId(item, idKey);
      if (id) rejected.push(id);
    }
  }
  return { valid, rejected };
}

export const parseEventItems = (items: readonly unknown[]) => splitValidItems(items, studyEventSchema, "eventId");
export const parsePointerItems = (items: readonly unknown[]) => splitValidItems(items, pointerChunkSchema, "chunkId");

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
export type SessionActionInput = z.infer<typeof sessionActionSchema>;
export type TaskActionInput = z.infer<typeof taskActionSchema>;
export type AnnotationInput = z.infer<typeof annotationSchema>;
