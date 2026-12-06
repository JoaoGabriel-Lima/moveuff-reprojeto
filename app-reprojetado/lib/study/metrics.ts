import type { PointerChunk, StudyEventEnvelope, StudyEventKind } from "./event-schema";
import type { StudyTaskId } from "./domain";
import { activeDurationMs } from "./server-clock";

export interface EvidenceProgress {
  overviewVisited: boolean;
  mapVisited: boolean;
  pwxMarkerSelected: boolean;
  pwxDetailsVisited: boolean;
  batteryDisplayed: boolean;
  communicationDisplayed: boolean;
  logsVisited: boolean;
  communicationLossOpened: boolean;
}

export interface LiveCounters {
  routesVisitedTotal: number;
  distinctRoutes: number;
  currentRoute: string | null;
  semanticClicks: number;
  unclassifiedClicks: number;
  bikesOpened: number;
  searches: number;
  filtersChanged: number;
  markerSelections: number;
  mapPans: number;
  mapZooms: number;
  logsOpened: number;
  actionAttempts: number;
  helpRequested: number;
  helpOffered: number;
  technicalInterruptions: number;
  decisionsVerbalized: number;
  completedWithoutHelp: number;
  observerNotes: number;
  clientErrors: number;
  pointerSamples: number;
  latestEventAt: string | null;
  latestEventAgeMs: number | null;
  latestTargetId: string | null;
  latestHeartbeatAt: string | null;
  pendingEventCount: number;
  pendingPointerChunkCount: number;
  interfaceActiveMs: number;
  taskActiveMs: number;
  sessionActiveMs: number;
}

export interface PointerMetrics {
  sampleCount: number;
  distanceNormalized: number;
  stationaryIntervalCount: number;
  stationaryIntervalsMs: number;
  returnCount: number;
}

export interface EvidenceTiming {
  targetId: string;
  firstAt: string;
  elapsedSincePreviousMs: number | null;
}

export interface InteractionMetrics {
  firstInteractionAt: string | null;
  firstInteractionRoute: string | null;
  firstInteractionTarget: string | null;
  timeToFirstInteractionMs: number | null;
  routeSequence: string[];
  revisitedRoutes: string[];
  evidenceTiming: EvidenceTiming[];
}

export interface AnnotationCounts {
  helpRequested: number;
  helpOffered: number;
  technicalInterruptions: number;
  decisionsVerbalized: number;
  completedWithoutHelp: number;
  observerNotes: number;
}

export interface DerivedStudyMetrics {
  pointer: PointerMetrics;
  interaction: InteractionMetrics;
  annotations: AnnotationCounts;
  unsentAtClose: number;
}

const semanticKinds = new Set([
  "route_viewed",
  "route_left",
  "semantic_click",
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
]);

const meaningfulKinds = new Set<StudyEventKind>([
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
]);

const evidenceTargets = [
  "map-marker-PWX2390",
  "bike-card-PWX2390",
  "detail-battery",
  "detail-communication",
  "logs-event-communication-loss",
] as const;

type EventWithServerTime = StudyEventEnvelope & { serverReceivedAt?: string };

function eventTimestamp(event: StudyEventEnvelope | undefined) {
  if (!event) return null;
  const withServerTime = event as EventWithServerTime;
  return withServerTime.serverReceivedAt ?? event.clientWallTimeIso;
}

function timestampMs(event: StudyEventEnvelope | undefined) {
  const timestamp = eventTimestamp(event);
  if (!timestamp) return null;
  const parsed = Date.parse(timestamp);
  return Number.isFinite(parsed) ? parsed : null;
}

export function derivePointerMetrics(pointerChunks: readonly PointerChunk[]): PointerMetrics {
  const samples = pointerChunks
    .slice()
    .sort((a, b) => a.endedMonotonicMs - b.endedMonotonicMs)
    .flatMap((chunk) => chunk.samples);
  let distanceNormalized = 0;
  let stationaryIntervalCount = 0;
  let stationaryIntervalsMs = 0;
  let returnCount = 0;
  let movedAwayFromRecentPoint = false;

  for (let index = 1; index < samples.length; index += 1) {
    const previous = samples[index - 1];
    const current = samples[index];
    const distance = Math.hypot(
      current.xNormalized - previous.xNormalized,
      current.yNormalized - previous.yNormalized,
    );
    distanceNormalized += distance;
    if (distance >= 0.03) movedAwayFromRecentPoint = true;
    if (distance < 0.005 && current.dtMs >= 1_000) {
      stationaryIntervalCount += 1;
      stationaryIntervalsMs += current.dtMs;
    }
    if (movedAwayFromRecentPoint && index >= 5) {
      const returnedTo = samples
        .slice(Math.max(0, index - 20), index - 3)
        .some((sample) => Math.hypot(
          current.xNormalized - sample.xNormalized,
          current.yNormalized - sample.yNormalized,
        ) < 0.03);
      if (returnedTo) {
        returnCount += 1;
        movedAwayFromRecentPoint = false;
      }
    }
  }

  return {
    sampleCount: samples.length,
    distanceNormalized,
    stationaryIntervalCount,
    stationaryIntervalsMs,
    returnCount,
  };
}

export function deriveAnnotationCounts(
  annotations: readonly { kind: string }[] = [],
): AnnotationCounts {
  return {
    helpRequested: annotations.filter((annotation) => annotation.kind === "help_requested").length,
    helpOffered: annotations.filter((annotation) => annotation.kind === "help_offered").length,
    technicalInterruptions: annotations.filter((annotation) => annotation.kind === "technical_interruption").length,
    decisionsVerbalized: annotations.filter((annotation) => annotation.kind === "decision_verbalized").length,
    completedWithoutHelp: annotations.filter((annotation) => annotation.kind === "completed_without_help").length,
    observerNotes: annotations.filter((annotation) => annotation.kind === "observer_note").length,
  };
}

export function deriveInteractionMetrics(
  events: readonly StudyEventEnvelope[],
  sessionStartedAt?: string | null,
): InteractionMetrics {
  const meaningfulEvents = events.filter((event) => meaningfulKinds.has(event.kind));
  const firstInteraction = meaningfulEvents[0];
  const routeSequence = events
    .filter((event) => event.kind === "route_viewed")
    .map((event) => event.route);
  const routeVisits = new Map<string, number>();
  routeSequence.forEach((route) => routeVisits.set(route, (routeVisits.get(route) ?? 0) + 1));
  const firstInteractionMs = timestampMs(firstInteraction);
  const sessionStartMs = sessionStartedAt ? Date.parse(sessionStartedAt) : null;

  const evidenceTiming: EvidenceTiming[] = [];
  let previousEvidenceAt: number | null = null;
  for (const targetId of evidenceTargets) {
    const event = events.find((candidate) => candidate.targetId === targetId);
    const firstAt = eventTimestamp(event);
    if (!event || !firstAt) continue;
    const currentAt = timestampMs(event);
    evidenceTiming.push({
      targetId,
      firstAt,
      elapsedSincePreviousMs: currentAt !== null && previousEvidenceAt !== null
        ? Math.max(0, currentAt - previousEvidenceAt)
        : null,
    });
    if (currentAt !== null) previousEvidenceAt = currentAt;
  }

  return {
    firstInteractionAt: eventTimestamp(firstInteraction),
    firstInteractionRoute: firstInteraction?.route ?? null,
    firstInteractionTarget: firstInteraction?.targetId ?? null,
    timeToFirstInteractionMs: firstInteractionMs !== null && sessionStartMs !== null && Number.isFinite(sessionStartMs)
      ? Math.max(0, firstInteractionMs - sessionStartMs)
      : null,
    routeSequence,
    revisitedRoutes: Array.from(routeVisits.entries())
      .filter(([, count]) => count > 1)
      .map(([route]) => route),
    evidenceTiming,
  };
}

export function deriveStudyMetrics(args: {
  events: readonly StudyEventEnvelope[];
  pointerChunks: readonly PointerChunk[];
  annotations?: readonly { kind: string }[];
  sessionStartedAt?: string | null;
  sessionStatus?: "running" | "paused" | "closing" | "ended" | null;
  pendingEventCount?: number;
  pendingPointerChunkCount?: number;
}): DerivedStudyMetrics {
  return {
    pointer: derivePointerMetrics(args.pointerChunks),
    interaction: deriveInteractionMetrics(args.events, args.sessionStartedAt),
    annotations: deriveAnnotationCounts(args.annotations),
    unsentAtClose: args.sessionStatus === "closing" || args.sessionStatus === "ended"
      ? (args.pendingEventCount ?? 0) + (args.pendingPointerChunkCount ?? 0)
      : 0,
  };
}

export function getEvidenceProgress(events: readonly StudyEventEnvelope[]): EvidenceProgress {
  const targetIds = new Set(events.map((event) => event.targetId));
  return {
    overviewVisited: events.some((event) => event.targetId === "route-overview" || event.targetId === "route-operation"),
    mapVisited: events.some((event) => event.targetId === "route-map" || event.targetId === "route-operation"),
    pwxMarkerSelected: targetIds.has("map-marker-PWX2390"),
    pwxDetailsVisited: events.some(
      (event) => event.kind === "bike_opened" && event.targetId === "bike-card-PWX2390",
    ),
    batteryDisplayed: targetIds.has("detail-battery"),
    communicationDisplayed: targetIds.has("detail-communication"),
    logsVisited: events.some((event) => event.targetId === "route-logs"),
    communicationLossOpened: targetIds.has("logs-event-communication-loss"),
  };
}

export function deriveCounters(args: {
  events: readonly StudyEventEnvelope[];
  pointerChunks: readonly PointerChunk[];
  annotations?: readonly { kind: string }[];
  latestHeartbeatAt?: string | null;
  pendingEventCount?: number;
  pendingPointerChunkCount?: number;
  session?: {
    startedAt: string;
    accumulatedPauseMs: number;
    pausedAt?: string | null;
    endedAt?: string | null;
  } | null;
  task?: {
    startedAt: string;
    accumulatedPauseMs: number;
    pausedAt?: string | null;
    endedAt?: string | null;
  } | null;
  now?: number;
}): LiveCounters {
  const { events, pointerChunks } = args;
  const routes = events
    .filter((event) => event.kind === "route_viewed")
    .map((event) => event.route);
  const now = args.now ?? Date.now();
  let visibleDurations = 0;
  let visibleSince: number | null = null;
  for (const event of events
    .filter((item) => item.kind === "visibility_changed")
    .sort((a, b) => (timestampMs(a) ?? 0) - (timestampMs(b) ?? 0))) {
    const eventTime = timestampMs(event);
    if (eventTime !== null && event.payload.visibility === "visible") {
      visibleSince = eventTime;
    } else if (event.payload.visibility === "hidden") {
      if (eventTime !== null && visibleSince !== null) {
        visibleDurations += Math.max(0, eventTime - visibleSince);
      } else if (typeof event.payload.visibleDurationMs === "number") {
        visibleDurations += Math.max(0, event.payload.visibleDurationMs);
      }
      visibleSince = null;
    }
  }
  if (visibleSince !== null) visibleDurations += Math.max(0, now - visibleSince);

  const annotationCounts = deriveAnnotationCounts(args.annotations);
  const latestEvent = events.at(-1);
  const latestEventAt = eventTimestamp(latestEvent);
  const latestEventTimestamp = timestampMs(latestEvent);

  return {
    routesVisitedTotal: routes.length,
    distinctRoutes: new Set(routes).size,
    currentRoute: routes.at(-1) ?? null,
    semanticClicks: events.filter((event) => semanticKinds.has(event.kind) && event.kind === "semantic_click").length,
    unclassifiedClicks: events.filter((event) => event.kind === "unclassified_click").length,
    bikesOpened: events.filter((event) => event.kind === "bike_opened").length,
    searches: events.filter((event) => event.kind === "search_used").length,
    filtersChanged: events.filter((event) => event.kind === "filter_changed").length,
    markerSelections: events.filter((event) => event.kind === "map_marker_selected").length,
    mapPans: events.filter((event) => event.kind === "map_pan_completed").length,
    mapZooms: events.filter((event) => event.kind === "map_zoom_changed").length,
    logsOpened: events.filter((event) => event.kind === "log_event_opened").length,
    actionAttempts: events.filter((event) => event.kind === "action_attempted").length,
    ...annotationCounts,
    clientErrors: events.filter((event) => ["client_error", "unhandled_rejection"].includes(event.kind)).length,
    pointerSamples: pointerChunks.reduce((total, chunk) => total + chunk.samples.length, 0),
    latestEventAt,
    latestEventAgeMs: latestEventTimestamp === null ? null : Math.max(0, now - latestEventTimestamp),
    latestTargetId: [...events].reverse().find((event) => Boolean(event.targetId))?.targetId ?? null,
    latestHeartbeatAt: args.latestHeartbeatAt ?? null,
    pendingEventCount: args.pendingEventCount ?? 0,
    pendingPointerChunkCount: args.pendingPointerChunkCount ?? 0,
    interfaceActiveMs: visibleDurations,
    taskActiveMs: args.task
      ? activeDurationMs(args.task.startedAt, args.task.accumulatedPauseMs, args.task.pausedAt, now, args.task.endedAt)
      : 0,
    sessionActiveMs: args.session
      ? activeDurationMs(args.session.startedAt, args.session.accumulatedPauseMs, args.session.pausedAt, now, args.session.endedAt)
      : 0,
  };
}

export function taskForEvent(
  activeTaskId: StudyTaskId | null,
  _event: StudyEventEnvelope,
) {
  return activeTaskId;
}
