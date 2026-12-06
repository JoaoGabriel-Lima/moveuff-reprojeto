export function formatAge(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "Agora";
  const seconds = Math.floor(ms / 1000);
  if (seconds < 2) return "Agora";
  if (seconds < 60) return `Há ${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Há ${hours} h`;
  return `Há ${Math.floor(hours / 24)} d`;
}

export const SCENARIO_UTC_OFFSET_MIN = -180;

export function scenarioMinutesOfDay(iso: string): number | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const local = new Date(ms + SCENARIO_UTC_OFFSET_MIN * 60_000);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

export function readingAgeMs(
  readingHHmm: string,
  scenarioNowIso: string,
): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(readingHHmm);
  const now = scenarioMinutesOfDay(scenarioNowIso);
  if (!match || now === null) return null;
  const reading = Number(match[1]) * 60 + Number(match[2]);
  return Math.max(0, now - reading) * 60_000;
}

export function scenarioClock(iso: string): string {
  const minutes = scenarioMinutesOfDay(iso);
  if (minutes === null) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function scenarioDayAgoLabel(nowIso: string, daysAgo: number): string {
  if (daysAgo === 1) return "Ontem";
  const ms = Date.parse(nowIso);
  if (!Number.isFinite(ms)) return "";
  const day = new Date(ms + SCENARIO_UTC_OFFSET_MIN * 60_000 - daysAgo * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(day.getUTCDate())}/${pad(day.getUTCMonth() + 1)}`;
}

export function minuteOfDayClock(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function scenarioDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const day = new Date(ms + SCENARIO_UTC_OFFSET_MIN * 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(day.getUTCDate())}/${pad(day.getUTCMonth() + 1)}`;
}

export function scenarioDateTime(iso: string): string {
  const clock = scenarioClock(iso);
  return clock ? `${scenarioDate(iso)} ${clock}` : "";
}

export function scenarioFullDateTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + SCENARIO_UTC_OFFSET_MIN * 60_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

export function scenarioDateYear(iso: string): string {
  const full = scenarioFullDateTime(iso);
  return full.slice(0, 10);
}

export function scenarioDateYearTime(iso: string): string {
  return scenarioFullDateTime(iso).slice(0, 16);
}
