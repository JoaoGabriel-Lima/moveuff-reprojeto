import { z } from "zod";

export const STUDY_SCHEMA_VERSION = 1 as const;

export const MAX_POINTER_DT_MS = 60_000;

export const studyEventKinds = [
  "route_viewed",
  "route_left",
  "semantic_click",
  "unclassified_click",
  "search_used",
  "filter_changed",
  "bike_opened",
  "map_marker_selected",
  "map_pan_completed",
  "map_zoom_changed",
  "log_event_opened",
  "action_attempted",
  "visibility_changed",
  "window_focus_changed",
  "client_error",
  "unhandled_rejection",
  "web_vital",
  "telemetry_flush_failed",
] as const;

export type StudyEventKind = (typeof studyEventKinds)[number];

export interface StudyEventEnvelope {
  eventId: string;
  schemaVersion: typeof STUDY_SCHEMA_VERSION;
  sessionId: string;
  clientInstanceId: string;
  sequenceNo: number;
  kind: StudyEventKind;
  clientMonotonicMs: number;
  clientWallTimeIso: string;
  route: string;
  targetId?: string;
  payload: Record<string, unknown>;
}

export interface PointerSample {
  dtMs: number;
  xNormalized: number;
  yNormalized: number;
  scrollX: number;
  scrollY: number;
  viewportWidth: number;
  viewportHeight: number;
  targetId?: string;
}

export interface PointerChunk {
  chunkId: string;
  sessionId: string;
  clientInstanceId: string;
  startedMonotonicMs: number;
  endedMonotonicMs: number;
  route: string;
  samples: PointerSample[];
}

const rawPayloadSchema = z.record(z.string(), z.unknown());

const payloadSchemas = {
  route_viewed: z.object({}),
  route_left: z.object({ route: z.string().max(200).optional() }),
  semantic_click: z.object({
    source: z.string().max(40).optional(),
    interaction: z.string().max(40).optional(),
    kind: z.string().max(40).optional(),
  }),
  unclassified_click: z.object({ source: z.string().max(40).optional() }),
  search_used: z.object({ queryLength: z.number().int().nonnegative().max(500).optional() }),
  filter_changed: z.object({ filter: z.enum(["bike", "severity", "kind"]).optional() }),
  bike_opened: z.object({ source: z.enum(["card", "detail"]).optional() }),
  map_marker_selected: z.object({
    source: z.enum(["map", "list"]).optional(),
    kind: z.string().max(40).optional(),
  }),
  map_pan_completed: z.object({}),
  map_zoom_changed: z.object({ zoom: z.number().finite().min(-10).max(24).optional() }),
  log_event_opened: z.object({
    bikeId: z.string().regex(/^[A-Z0-9]{3,12}$/).optional(),
    severity: z.enum(["info", "warning", "critical"]).optional(),
  }),
  action_attempted: z.object({ action: z.string().max(50).optional() }),
  visibility_changed: z.object({
    visibility: z.enum(["visible", "hidden"]).optional(),
    visibleDurationMs: z.number().finite().nonnegative().max(86_400_000).optional(),
  }),
  window_focus_changed: z.object({ focused: z.boolean().optional() }),
  client_error: z.object({ source: z.string().max(40).optional() }),
  unhandled_rejection: z.object({ source: z.string().max(40).optional() }),
  web_vital: z.object({ name: z.string().max(40).optional(), metric: z.string().max(40).optional() }),
  telemetry_flush_failed: z.object({ status: z.number().int().min(400).max(599).optional() }),
} as const satisfies Record<StudyEventKind, z.ZodTypeAny>;

export const studyEventSchema = z
  .object({
    eventId: z.string().uuid(),
    schemaVersion: z.literal(STUDY_SCHEMA_VERSION),
    sessionId: z.string().uuid(),
    clientInstanceId: z.string().uuid(),
    sequenceNo: z.number().int().nonnegative().max(10_000_000),
    kind: z.enum(studyEventKinds),
    clientMonotonicMs: z.number().finite().nonnegative(),
    clientWallTimeIso: z.string().datetime({ offset: true }),
    route: z.string().min(1).max(200),
    targetId: z.string().min(1).max(120).optional(),
    payload: rawPayloadSchema,
  })
  .strict()
  .superRefine((value, context) => {
    const result = payloadSchemas[value.kind].safeParse(value.payload);
    if (!result.success) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["payload"],
        message: "Payload de evento inválido.",
      });
    }
  })
  .transform((value) => ({
    ...value,
    payload: payloadSchemas[value.kind].parse(value.payload),
  }));

const pointerSampleSchema = z
  .object({
    dtMs: z.number().finite().nonnegative().max(MAX_POINTER_DT_MS),
    xNormalized: z.number().finite().min(0).max(1),
    yNormalized: z.number().finite().min(0).max(1),
    scrollX: z.number().finite().min(-10_000_000).max(10_000_000),
    scrollY: z.number().finite().min(-10_000_000).max(10_000_000),
    viewportWidth: z.number().int().positive().max(20_000),
    viewportHeight: z.number().int().positive().max(20_000),
    targetId: z.string().min(1).max(120).optional(),
  })
  .strict();

export const pointerChunkSchema = z
  .object({
    chunkId: z.string().uuid(),
    sessionId: z.string().uuid(),
    clientInstanceId: z.string().uuid(),
    startedMonotonicMs: z.number().finite().nonnegative(),
    endedMonotonicMs: z.number().finite().nonnegative(),
    route: z.string().min(1).max(200),
    samples: z.array(pointerSampleSchema).min(1).max(50),
  })
  .strict()
  .refine((value) => value.endedMonotonicMs >= value.startedMonotonicMs, {
    message: "endedMonotonicMs must be greater than or equal to startedMonotonicMs",
  });

export const heartbeatSchema = z
  .object({
    clientInstanceId: z.string().uuid(),
    route: z.string().min(1).max(200),
    selectedBikeId: z.string().max(32).nullable().optional(),
    visibility: z.enum(["visible", "hidden"]),
    viewportWidth: z.number().int().positive().max(20_000),
    viewportHeight: z.number().int().positive().max(20_000),
    pendingEventCount: z.number().int().nonnegative().max(100_000),
    pendingPointerChunkCount: z.number().int().nonnegative().max(100_000),
    clientWallTimeIso: z.string().datetime({ offset: true }),
  })
  .strict();

export type ParsedStudyEvent = z.infer<typeof studyEventSchema>;
export type ParsedPointerChunk = z.infer<typeof pointerChunkSchema>;
export type ParsedHeartbeat = z.infer<typeof heartbeatSchema>;
