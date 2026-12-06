import type { PastLoan } from "./loan";

export type DayPart = "all" | "dawn" | "morning" | "afternoon" | "night";

export const DAY_PARTS: Record<DayPart, { label: string; from: number; to: number }> = {
  all: { label: "Qualquer horário", from: 0, to: 24 * 60 },
  dawn: { label: "Madrugada (0h–6h)", from: 0, to: 6 * 60 },
  morning: { label: "Manhã (6h–12h)", from: 6 * 60, to: 12 * 60 },
  afternoon: { label: "Tarde (12h–18h)", from: 12 * 60, to: 18 * 60 },
  night: { label: "Noite (18h–24h)", from: 18 * 60, to: 24 * 60 },
};

export interface TripFilter {
  fromDaysAgo: number;
  toDaysAgo: number;
  dayPart: DayPart;
  user: string;
}

export const DAY_RANGES = [
  { key: "7", label: "7 dias", days: 7 },
  { key: "30", label: "30 dias", days: 30 },
  { key: "90", label: "90 dias", days: 90 },
] as const;

export const DEFAULT_TRIP_FILTER: TripFilter = { fromDaysAgo: 30, toDaysAgo: 0, dayPart: "all", user: "" };

export function rangeKeyOf(filter: Pick<TripFilter, "fromDaysAgo" | "toDaysAgo">): string | null {
  if (filter.toDaysAgo !== 0) return null;
  return DAY_RANGES.find((r) => r.days === filter.fromDaysAgo)?.key ?? null;
}

const normalize = (text: string) => text.toUpperCase().replace(/[^0-9A-F]/g, "");

export function matchesFilter(loan: PastLoan, filter: TripFilter): boolean {
  if (loan.daysAgo > filter.fromDaysAgo || loan.daysAgo < filter.toDaysAgo) return false;
  if (filter.dayPart !== "all") {
    const { from, to } = DAY_PARTS[filter.dayPart];
    const start = loan.endMinuteOfDay - loan.durationMin;
    if (!(start < to && loan.endMinuteOfDay > from)) return false;
  }
  const query = normalize(filter.user.replace(/^\s*u-?/i, ""));
  if (query && !normalize(loan.userCode.slice(2)).includes(query)) return false;
  return true;
}

export function filterLoans(loans: readonly PastLoan[], filter: TripFilter): PastLoan[] {
  return loans.filter((loan) => matchesFilter(loan, filter));
}

export function isFiltered(filter: TripFilter): boolean {
  return filter.dayPart !== "all" || filter.user.trim() !== "" || rangeKeyOf(filter) !== "30";
}
