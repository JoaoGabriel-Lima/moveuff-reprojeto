import { describe, expect, it } from "vitest";
import { loanHistoryFor } from "@/lib/moveuff/loan";
import { DEFAULT_TRIP_FILTER, filterLoans, isFiltered, matchesFilter, rangeKeyOf } from "@/lib/moveuff/trip-filter";
import { createScenarioRuntime } from "@/lib/study/scenario-engine";

const snap = createScenarioRuntime().getSnapshot(0);
const loans = loanHistoryFor(snap.bikes.find((b) => b.id === "PYT1238")!, snap.stations);

describe("filtro de usos e viagens", () => {
  it("por padrão, os últimos 30 dias, sem outro recorte", () => {
    const shown = filterLoans(loans, DEFAULT_TRIP_FILTER);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((l) => l.daysAgo <= 30)).toBe(true);
    expect(isFiltered(DEFAULT_TRIP_FILTER)).toBe(false);
    expect(rangeKeyOf(DEFAULT_TRIP_FILTER)).toBe("30");
  });

  it("uma faixa de dias no passado não é atalho", () => {
    const filter = { ...DEFAULT_TRIP_FILTER, fromDaysAgo: 20, toDaysAgo: 11 };
    expect(rangeKeyOf(filter)).toBeNull();
    expect(filterLoans(loans, filter).every((l) => l.daysAgo >= 11 && l.daysAgo <= 20)).toBe(true);
  });

  it("período do dia: vale o uso que esteve em andamento naquele período", () => {
    const loan = { ...loans[0], endMinuteOfDay: 12 * 60 + 10, durationMin: 30 };
    expect(matchesFilter(loan, { ...DEFAULT_TRIP_FILTER, fromDaysAgo: 90, dayPart: "morning" })).toBe(true);
    expect(matchesFilter(loan, { ...DEFAULT_TRIP_FILTER, fromDaysAgo: 90, dayPart: "afternoon" })).toBe(true);
    expect(matchesFilter(loan, { ...DEFAULT_TRIP_FILTER, fromDaysAgo: 90, dayPart: "night" })).toBe(false);
  });

  it("acha o usuário pelo pedaço do pseudônimo, com ou sem o U-", () => {
    const code = loans[0].userCode;
    const all = { ...DEFAULT_TRIP_FILTER, fromDaysAgo: 90 };
    for (const query of [code, code.slice(2), code.slice(2, 5).toLowerCase(), `u${code.slice(2)}`]) {
      const found = filterLoans(loans, { ...all, user: query });
      expect(found.length).toBeGreaterThan(0);
      expect(found.every((l) => l.userCode.includes(code.slice(2, 5)))).toBe(true);
    }
  });

  it("usuários frequentes aparecem em mais de um uso", () => {
    const counts = new Map<string, number>();
    for (const l of loans) counts.set(l.userCode, (counts.get(l.userCode) ?? 0) + 1);
    expect(Math.max(...counts.values())).toBeGreaterThan(2);
  });
});
