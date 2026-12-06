const forbiddenKeyPattern =
  /(text|value|clipboard|dom|html|inner|input|password|audio|video|screen|gaze|attention|^query$)/i;

const allowedPrimitive = (value: unknown) =>
  value === null ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value)) ||
  (typeof value === "string" && value.length <= 120);

export function redactTelemetryPayload(payload: Record<string, unknown>) {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (forbiddenKeyPattern.test(key)) continue;
    if (allowedPrimitive(value)) result[key] = value;
    else if (Array.isArray(value) && value.length <= 20) {
      const safeValues = value.filter(allowedPrimitive);
      if (safeValues.length === value.length) result[key] = safeValues;
    }
  }
  return result;
}

export function redactEventTarget(targetId?: string) {
  return targetId && /^[a-z0-9][a-z0-9._:-]{0,119}$/i.test(targetId)
    ? targetId
    : undefined;
}
