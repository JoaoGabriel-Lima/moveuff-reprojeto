"use client";

import { useEffect, useMemo, useState } from "react";
import { cx } from "@/utils/cx";
import { smoothPath, useWidth } from "./energy-chart";

export const STATION_COLORS = [
  { stroke: "stroke-chart-1", bg: "bg-chart-1" },
  { stroke: "stroke-chart-2", bg: "bg-chart-2" },
  { stroke: "stroke-chart-7", bg: "bg-chart-7" },
  { stroke: "stroke-chart-8", bg: "bg-chart-8" },
] as const;

export interface StationLine {
  id: string;
  name: string;
  colorIndex: number;
  values: (number | null)[];
}

const PAD = { left: 48, right: 44, top: 12, bottom: 26 };

function segments(points: ([number, number] | null)[]): [number, number][][] {
  const out: [number, number][][] = [];
  let current: [number, number][] = [];
  for (const p of points) {
    if (p) current.push(p);
    else if (current.length) {
      out.push(current);
      current = [];
    }
  }
  if (current.length) out.push(current);
  return out;
}

export function StationRatioChart({
  lines,
  axis,
  height = 208,
  ariaLabel,
}: {
  lines: readonly StationLine[];
  axis: readonly { label: string; tick?: string }[];
  height?: number;
  ariaLabel: string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = axis.length;
  const all = lines.flatMap((l) => l.values.filter((v): v is number => v !== null));
  const max = Math.max(120, Math.ceil(Math.max(...all, 0) / 20) * 20);
  const innerW = width - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / Math.max(1, n - 1)) * innerW;
  const y = (v: number) => PAD.top + innerH - (Math.min(v, max) / max) * innerH;

  const geometry = useMemo(
    () =>
      lines.map((line) => {
        const pts = line.values.map((v, i) => (v === null ? null : ([x(i), y(v)] as [number, number])));
        const lastIndex = line.values.reduce<number>((last, v, i) => (v === null ? last : i), -1);
        return { line, paths: segments(pts).map((seg) => (seg.length === 1 ? `M${seg[0][0]} ${seg[0][1]} h0.1` : smoothPath(seg))), lastIndex };
      }),
    [lines, width, height, n, max],
  );

  const endLabels = useMemo(() => {
    const items = geometry
      .filter((g) => g.lastIndex >= 0)
      .map((g) => ({ g, y: y(g.line.values[g.lastIndex] as number), value: g.line.values[g.lastIndex] as number }))
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < items.length; i += 1) if (items[i].y - items[i - 1].y < 15) items[i].y = items[i - 1].y + 15;
    return items;
  }, [geometry, height, max]);

  const ticks = [0, 50, 100].filter((t) => t <= max).concat(max > 100 ? [max] : []);
  const axisIdx = useMemo(() => {
    const candidates = axis.map((_, i) => i).filter((i) => (axis.some((a) => a.tick) ? axis[i].tick : true));
    const every = Math.max(1, Math.ceil(candidates.length / Math.max(2, Math.floor(width / 72))));
    return candidates.filter((_, k) => k % every === 0);
  }, [axis, width]);

  const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHover(Math.min(n - 1, Math.max(0, Math.round(((event.clientX - rect.left - PAD.left) / innerW) * (n - 1)))));
  };
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const stride = event.shiftKey ? Math.max(1, Math.round(n / 12)) : 1;
    const current = hover ?? n - 1;
    if (event.key === "ArrowLeft") setHover(Math.max(0, current - stride));
    else if (event.key === "ArrowRight") setHover(Math.min(n - 1, current + stride));
    else if (event.key === "Home") setHover(0);
    else if (event.key === "End") setHover(n - 1);
    else if (event.key === "Escape") setHover(null);
    else return;
    event.preventDefault();
  };
  const hx = hover !== null ? x(hover) : 0;
  const tooltipShift = hx < 110 ? "translate-x-0" : hx > width - 170 ? "-translate-x-full" : "-translate-x-1/2";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-2-regular text-text-secondary" aria-hidden>
        {lines.map((line) => (
          <span key={line.id} className="inline-flex items-center gap-2">
            <span className={cx("h-0.5 w-4 rounded-full", STATION_COLORS[line.colorIndex % STATION_COLORS.length].bg)} />
            {line.name}
          </span>
        ))}
        <span className="inline-flex items-center gap-2">
          <span className="h-0 w-4 border-t-2 border-dashed border-border-button-hover" />
          100% = esperado
        </span>
      </div>
      <div
        ref={wrapRef}
        className="relative w-full touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setHover(null)}
        role="application"
        aria-roledescription="gráfico"
        tabIndex={0}
        aria-label={`${ariaLabel}. Use as setas para percorrer os valores.`}
        data-study-id="station-ratio-chart"
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={PAD.left + innerW} y1={y(t)} y2={y(t)} strokeWidth="1" className="stroke-separator-border" />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-text-tertiary text-[11px] tabular-nums">
                {t}%
              </text>
            </g>
          ))}
          <line x1={PAD.left} x2={PAD.left + innerW} y1={y(100)} y2={y(100)} strokeWidth="1.5" strokeDasharray="5 4" className="stroke-border-button-hover" />
          {geometry.map(({ line, paths }) => (
            <g key={line.id}>
              {paths.map((d, k) => (
                <path key={k} d={d} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={STATION_COLORS[line.colorIndex % STATION_COLORS.length].stroke} />
              ))}
            </g>
          ))}
          {endLabels.map(({ g, y: ly, value }) => (
            <g key={g.line.id}>
              <circle cx={x(g.lastIndex)} cy={y(value)} r="3.5" strokeWidth="2" className={cx("fill-background-primary-default", STATION_COLORS[g.line.colorIndex % STATION_COLORS.length].stroke)} />
              <text x={PAD.left + innerW + 8} y={ly + 4} className="fill-text-primary text-[11px] tabular-nums">
                {value}%
              </text>
            </g>
          ))}
          {axisIdx.map((i) => (
            <text key={i} x={x(i)} y={height - 8} textAnchor={i === 0 ? "start" : "middle"} className="fill-text-tertiary text-[11px] tabular-nums">
              {axis[i].tick ?? axis[i].label}
            </text>
          ))}
          {hover !== null ? (
            <g pointerEvents="none">
              <line x1={hx} x2={hx} y1={PAD.top} y2={height - PAD.bottom} strokeWidth="1" strokeDasharray="3 3" className="stroke-border-button-hover" />
              {lines.map((line) =>
                line.values[hover] === null ? null : (
                  <circle key={line.id} cx={hx} cy={y(line.values[hover] as number)} r="4" strokeWidth="2" className={cx("fill-background-primary-default", STATION_COLORS[line.colorIndex % STATION_COLORS.length].stroke)} />
                ),
              )}
            </g>
          ) : null}
        </svg>
        {hover !== null ? (
          <div
            className={cx("pointer-events-none absolute top-2 z-20 rounded-lg border border-border-button-default bg-background-primary-default px-2 py-2 shadow-dropdown", tooltipShift)}
            style={{ left: hx }}
            role="status"
          >
            {lines.map((line) => (
              <span key={line.id} className="flex items-center gap-2 whitespace-nowrap">
                <span className={cx("h-0.5 w-3 rounded-full", STATION_COLORS[line.colorIndex % STATION_COLORS.length].bg)} aria-hidden />
                <span className="text-body-medium tabular-nums text-text-primary">{line.values[hover] === null ? "—" : `${line.values[hover]}%`}</span>
                <span className="text-body-2-regular text-text-secondary">{line.name}</span>
              </span>
            ))}
            <span className="block whitespace-nowrap text-body-2-regular tabular-nums text-text-tertiary">
              {axis[hover].label}
              {lines.every((l) => l.values[hover] === null) ? " · sem sol" : ""}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function useNameWidth(names: readonly string[]): number {
  const key = names.join("|");
  const [width, setWidth] = useState(160);
  useEffect(() => {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return;
    context.font = `12px ${getComputedStyle(document.body).fontFamily}`;
    setWidth(Math.ceil(Math.max(...key.split("|").map((name) => context.measureText(name).width))) + 16);
  }, [key]);
  return width;
}

const HEAT_STEPS = [
  { min: 95, opacity: 1, label: "95% ou mais" },
  { min: 85, opacity: 0.72, label: "85–94%" },
  { min: 70, opacity: 0.48, label: "70–84%" },
  { min: 50, opacity: 0.28, label: "50–69%" },
  { min: -Infinity, opacity: 0.12, label: "menos de 50%" },
] as const;
const heatOf = (v: number) => HEAT_STEPS.find((s) => v >= s.min)!;

export function StationHeatmap({
  rows,
  days,
  ariaLabel,
}: {
  rows: readonly StationLine[];
  days: readonly { label: string; tick: string; partial: boolean }[];
  ariaLabel: string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null);
  const measuredNameW = useNameWidth(rows.map((r) => r.name));
  const stacked = width < 480;
  const nameW = stacked ? 0 : measuredNameW;
  const labelH = stacked ? 18 : 0;
  const cols = days.length;
  const cellW = Math.max(4, (width - nameW) / cols);
  const cellH = stacked ? 22 : 28;
  const rowTop = (r: number) => r * (labelH + cellH + 2) + labelH;
  const height = rowTop(rows.length) - labelH + 22;
  const every = Math.max(1, Math.ceil(cols / Math.max(2, Math.floor((width - nameW) / 56))));
  const active = hover ? rows[hover.row].values[hover.col] : null;

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={wrapRef}
        className="relative w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        role="application"
        aria-roledescription="gráfico"
        tabIndex={0}
        aria-label={`${ariaLabel}. Use as setas para percorrer os dias e as estações.`}
        onKeyDown={(event) => {
          const cur = hover ?? { row: 0, col: cols - 1 };
          const moves: Record<string, () => { row: number; col: number }> = {
            ArrowLeft: () => ({ ...cur, col: Math.max(0, cur.col - 1) }),
            ArrowRight: () => ({ ...cur, col: Math.min(cols - 1, cur.col + 1) }),
            ArrowUp: () => ({ ...cur, row: Math.max(0, cur.row - 1) }),
            ArrowDown: () => ({ ...cur, row: Math.min(rows.length - 1, cur.row + 1) }),
          };
          if (event.key === "Escape") setHover(null);
          else if (moves[event.key]) setHover(moves[event.key]());
          else return;
          event.preventDefault();
        }}
        data-study-id="station-heatmap"
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {rows.map((row, r) => (
            <g key={row.id}>
              <text x={0} y={stacked ? rowTop(r) - 5 : rowTop(r) + cellH / 2 + 4} className="fill-text-secondary text-[12px]">
                {row.name}
              </text>
              {row.values.map((v, c) => (
                <rect
                  key={c}
                  x={nameW + c * cellW + 1}
                  y={rowTop(r)}
                  width={Math.max(1, cellW - 2)}
                  height={cellH}
                  rx={Math.min(4, (cellW - 2) / 2)}
                  className={cx(
                    v === null ? "fill-background-tertiary-default" : "fill-accent-line",
                    days[c].partial && "stroke-border-button-hover",
                    hover && hover.row === r && hover.col === c && "stroke-text-primary",
                  )}
                  fillOpacity={v === null ? 1 : heatOf(v).opacity}
                  strokeWidth={hover && hover.row === r && hover.col === c ? 1.5 : days[c].partial ? 1 : 0}
                  strokeDasharray={hover && hover.row === r && hover.col === c ? undefined : "2 2"}
                  onPointerEnter={() => setHover({ row: r, col: c })}
                />
              ))}
            </g>
          ))}
          {days.map((d, c) =>
            c % every === 0 ? (
              <text
                key={d.label}
                x={nameW + c * cellW + cellW / 2}
                y={height - 6}
                textAnchor={nameW + c * cellW + cellW / 2 > width - 20 ? "end" : nameW + c * cellW < 20 ? "start" : "middle"}
                className="fill-text-tertiary text-[11px] tabular-nums"
              >
                {d.tick}
              </text>
            ) : null,
          )}
        </svg>
        {hover ? (
          <div
            className={cx(
              "pointer-events-none absolute z-20 rounded-lg border border-border-button-default bg-background-primary-default px-2 py-2 shadow-dropdown",
              hover.row > 0 && "-translate-y-full",
              nameW + hover.col * cellW > width - 160
                ? "-translate-x-full"
                : nameW + hover.col * cellW < 80
                  ? "-translate-x-2"
                  : "-translate-x-1/2",
            )}
            style={{
              left: nameW + hover.col * cellW + cellW / 2,
              top: hover.row > 0 ? rowTop(hover.row) - 6 : rowTop(0) + cellH + 6,
            }}
            role="status"
          >
            <span className="block text-body-medium tabular-nums text-text-primary">{active === null ? "Sem dado" : `${active}% do esperado`}</span>
            <span className="block whitespace-nowrap text-body-2-regular text-text-secondary">{rows[hover.row].name}</span>
            <span className="block whitespace-nowrap text-body-2-regular tabular-nums text-text-tertiary">
              {days[hover.col].label}
              {days[hover.col].partial ? " (até agora)" : ""}
            </span>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-2-regular text-text-secondary" aria-hidden>
        <span>% do esperado no dia:</span>
        {[...HEAT_STEPS].reverse().map((s) => (
          <span key={s.label} className="inline-flex items-center gap-2">
            <span className="size-3 rounded-[3px] bg-accent-line" style={{ opacity: s.opacity }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}
