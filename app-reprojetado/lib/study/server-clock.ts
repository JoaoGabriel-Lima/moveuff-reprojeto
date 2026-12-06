export function activeDurationMs(
  startedAtIso: string,
  accumulatedPauseMs: number,
  pausedAtIso?: string | null,
  now = Date.now(),
  endedAtIso?: string | null,
) {
  const startedAt = Date.parse(startedAtIso);
  if (!Number.isFinite(startedAt)) return 0;
  const end = pausedAtIso ? Date.parse(pausedAtIso) : endedAtIso ? Date.parse(endedAtIso) : now;
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, end - startedAt - Math.max(0, accumulatedPauseMs));
}

export function addPauseDuration(
  pausedAtIso: string | null | undefined,
  accumulatedPauseMs: number,
  resumedAtIso = new Date().toISOString(),
) {
  if (!pausedAtIso) return accumulatedPauseMs;
  const pausedAt = Date.parse(pausedAtIso);
  const resumedAt = Date.parse(resumedAtIso);
  if (!Number.isFinite(pausedAt) || !Number.isFinite(resumedAt)) {
    return accumulatedPauseMs;
  }
  return accumulatedPauseMs + Math.max(0, resumedAt - pausedAt);
}
