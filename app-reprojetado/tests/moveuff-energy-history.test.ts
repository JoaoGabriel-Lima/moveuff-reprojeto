import { describe, expect, it } from "vitest";
import {
  DAY,
  clockOf,
  combineModels,
  dateOf,
  dayIndexOf,
  dayStartMs,
  historyFor,
  historyNow,
  historyStart,
  rangeLabel,
  ratioSeries,
  shiftWindow,
  solarModel,
  tabOf,
  windowOfDays,
} from "@/lib/moveuff/energy-history";

const HOUR = 3_600_000;
const NOW = historyNow(14 * 60 + 10, Date.parse("2026-11-14T20:00:00-03:00"));

describe("histórico de geração solar", () => {
  const model = solarModel(1140, 1200, NOW);

  it("usa o dia real e a hora do cenário", () => {
    expect(dateOf(NOW)).toBe("14/11");
    expect(clockOf(NOW)).toBe("14:10");
  });

  it("termina exatamente na leitura de agora", () => {
    const h = historyFor(model, NOW - 6 * HOUR, NOW);
    expect(h.kind).toBe("power");
    expect(h.points[h.points.length - 1]).toMatchObject({ atMs: NOW, watts: 1140, expectedW: 1200 });
  });

  it("é determinístico", () => {
    expect(historyFor(solarModel(1140, 1200, NOW), NOW - DAY, NOW)).toEqual(historyFor(model, NOW - DAY, NOW));
  });

  it("não gera à noite e não passa de agora", () => {
    expect(model.at(dayStartMs(dayIndexOf(NOW)) + 2 * HOUR)).toMatchObject({ watts: 0, expectedW: 0 });
    expect(model.at(NOW + HOUR)).toBeNull();
  });

  it("o dia é mais longo no verão que no inverno", () => {
    const sunHours = (day: number) => {
      let n = 0;
      for (let t = dayStartMs(day); t < dayStartMs(day + 1); t += 15 * 60_000) if ((model.at(t)?.expectedW ?? 0) > 0) n += 1;
      return n / 4;
    };
    const today = dayIndexOf(NOW);
    expect(sunHours(today - 1)).toBeGreaterThan(sunHours(today - 160));
  });

  it("alinha a grade ao relógio e marca as horas cheias no eixo", () => {
    const h = historyFor(model, NOW - 6 * HOUR, NOW);
    if (h.kind !== "power") throw new Error();
    expect(clockOf(h.points[0].atMs)).toBe("08:10");
    expect(h.points.filter((p) => p.tick).map((p) => p.tick)).toEqual(["09:00", "10:00", "11:00", "12:00", "13:00", "14:00"]);
  });

  it("acima de duas semanas soma a energia por dia, com hoje parcial", () => {
    const h = historyFor(model, NOW - 30 * DAY, NOW);
    if (h.kind !== "daily") throw new Error("esperava série diária");
    expect(h.points).toHaveLength(31);
    expect(h.points[30].partial).toBe(true);
    expect(h.points[29].partial).toBe(false);
    expect(h.points.slice(1).every((p) => p.kWh > 0 && p.kWh <= p.expectedKWh * 1.1)).toBe(true);
  });

  it("uma estação abaixo do esperado agora estava normal horas antes", () => {
    const low = solarModel(380, 1200, NOW);
    const before = low.at(NOW - 4 * HOUR)!;
    expect(before.watts / before.expectedW).toBeGreaterThan(0.85);
  });

  it("a faixa do calendário acende a aba de mesma duração", () => {
    const today = dayIndexOf(NOW);
    const onlyToday = windowOfDays(today, today, NOW);
    expect(onlyToday).toEqual({ startMs: NOW - DAY, endMs: NOW });
    expect(tabOf(onlyToday.startMs, onlyToday.endMs)).toBe("24h");
    const week = windowOfDays(today - 6, today, NOW);
    expect(tabOf(week.startMs, week.endMs)).toBe("7d");
    const day = windowOfDays(today - 10, today - 10, NOW);
    expect(tabOf(day.startMs, day.endMs)).toBe("24h");
    expect(rangeLabel(day.startMs, day.endMs)).toBe("04/11");
    const ten = windowOfDays(today - 20, today - 11, NOW);
    expect(tabOf(ten.startMs, ten.endMs)).toBe("custom");
    expect(rangeLabel(ten.startMs, ten.endMs)).toBe("25/10 – 03/11");
  });

  it("as setas andam pela duração da faixa, sem passar de agora nem do início", () => {
    expect(shiftWindow(NOW - 6 * HOUR, NOW, NOW, 1)).toEqual({ startMs: NOW - 6 * HOUR, endMs: NOW });
    expect(shiftWindow(NOW - 6 * HOUR, NOW, NOW, -1)).toEqual({ startMs: NOW - 12 * HOUR, endMs: NOW - 6 * HOUR });
    const first = historyStart(NOW);
    expect(shiftWindow(first, first + DAY, NOW, -1)).toEqual({ startMs: first, endMs: first + DAY });
  });

  it("o total da frota é a soma das estações, e cada estação oscila no próprio ritmo", () => {
    const a = solarModel(1140, 1200, NOW, 0);
    const b = solarModel(380, 1200, NOW, 2);
    const total = combineModels([a, b]);
    const t = NOW - 3 * HOUR;
    expect(total.at(t)).toEqual({ watts: a.at(t)!.watts + b.at(t)!.watts, expectedW: a.at(t)!.expectedW + b.at(t)!.expectedW });
    expect(total.at(NOW)).toEqual({ watts: 1520, expectedW: 2400 });
    expect(solarModel(1140, 1200, NOW, 1).at(t)).not.toEqual(a.at(t));
  });

  it("a % do esperado some à noite e mostra a queda de uma estação", () => {
    const low = solarModel(380, 1200, NOW, 2);
    const day = ratioSeries(historyFor(low, NOW - 24 * HOUR, NOW));
    expect(day.some((v) => v === null)).toBe(true);
    expect(day[day.length - 1]).toBe(32);
    const daily = ratioSeries(historyFor(low, NOW - 30 * DAY, NOW));
    expect(daily.every((v) => v === null || (v > 30 && v <= 110))).toBe(true);
  });
});
