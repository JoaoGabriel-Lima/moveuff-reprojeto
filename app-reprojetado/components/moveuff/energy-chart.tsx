"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatWatts } from "@/lib/moveuff/energy";
import { formatKWh } from "@/lib/moveuff/energy-history";
import { cx } from "@/utils/cx";

const H = 208;
const PAD = { left: 56, right: 8, top: 12, bottom: 26 };

export function niceMax(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  const step = magnitude / 2;
  return Math.ceil((value * 1.1) / step) * step;
}

export function smoothPath(points: readonly [number, number][]): string {
  return points
    .map(([x, y], i) => {
      if (i === 0) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
      const [px, py] = points[i - 1];
      const mx = (px + x) / 2;
      return `C${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

export function useWidth<T extends HTMLElement>(initial = 640) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export interface ChartPoint {
  label: string;
  tick?: string;
  watts: number;
  expectedW?: number;
}

export function EnergyAreaChart({
  series,
  expectedW,
  className,
  height = H,
  ariaLabel = "Geração de energia nas últimas 6 horas",
  showLegend = true,
}: {
  series: readonly ChartPoint[];
  expectedW?: number;
  className?: string;
  height?: number;
  ariaLabel?: string;
  showLegend?: boolean;
}) {
  const gradientId = useId();
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const curveExpected = series.some((p) => p.expectedW !== undefined);
  const hasExpected = curveExpected || Boolean(expectedW);

  const geometry = useMemo(() => {
    const top = Math.max(...series.map((p) => Math.max(p.watts, p.expectedW ?? 0)), expectedW ?? 0);
    const max = niceMax(top);
    const innerW = width - PAD.left - PAD.right;
    const innerH = height - PAD.top - PAD.bottom;
    const y = (watts: number) => PAD.top + innerH - (watts / max) * innerH;
    const x = (i: number) => PAD.left + (i / Math.max(1, series.length - 1)) * innerW;
    const pts = series.map((p, i) => [x(i), y(p.watts)] as [number, number]);
    const line = smoothPath(pts);
    const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${PAD.top + innerH} L${pts[0][0].toFixed(1)} ${PAD.top + innerH} Z`;
    const ticks = [0, 0.5, 1].map((t) => ({ y: PAD.top + innerH - t * innerH, value: t * max }));
    const expectedLine = curveExpected ? smoothPath(series.map((p, i) => [x(i), y(p.expectedW ?? 0)] as [number, number])) : null;
    return { pts, line, area, ticks, innerW, expectedLine, expectedY: !curveExpected && expectedW ? y(expectedW) : null };
  }, [series, expectedW, width, height, curveExpected]);

  const axis = useMemo(() => {
    const candidates = series.map((p, i) => i).filter((i) => (series.some((p) => p.tick) ? series[i].tick : true));
    const fit = Math.max(2, Math.floor(width / 72));
    const every = Math.max(1, Math.ceil(candidates.length / fit));
    const chosen = candidates.filter((_, k) => k % every === 0);
    if (!series.some((p) => p.tick) && chosen[chosen.length - 1] !== series.length - 1) chosen.push(series.length - 1);
    return chosen;
  }, [series, width]);

  const active = hover !== null ? series[hover] : null;
  const activePt = hover !== null ? geometry.pts[hover] : null;
  const last = geometry.pts[geometry.pts.length - 1];

  const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = (event.clientX - rect.left - PAD.left) / geometry.innerW;
    setHover(Math.min(series.length - 1, Math.max(0, Math.round(ratio * (series.length - 1)))));
  };
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const stride = event.shiftKey ? Math.max(1, Math.round(series.length / 12)) : 1;
    const current = hover ?? series.length - 1;
    if (event.key === "ArrowLeft") setHover(Math.max(0, current - stride));
    else if (event.key === "ArrowRight") setHover(Math.min(series.length - 1, current + stride));
    else if (event.key === "Home") setHover(0);
    else if (event.key === "End") setHover(series.length - 1);
    else if (event.key === "Escape") setHover(null);
    else return;
    event.preventDefault();
  };
  const tooltipShift = activePt ? (activePt[0] < 90 ? "translate-x-0" : activePt[0] > width - 90 ? "-translate-x-full" : "-translate-x-1/2") : "";
  const activeExpected = active ? (active.expectedW ?? expectedW) : undefined;

  return (
    <div className={cx("flex w-full flex-col gap-2", className)}>
      {showLegend ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-2-regular text-text-secondary" aria-hidden>
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-4 rounded-full bg-accent-line" /> Gerado
          </span>
          {hasExpected ? (
            <span className="inline-flex items-center gap-2">
              <span className="h-0 w-4 border-t-2 border-dashed border-border-button-hover" /> Esperado
            </span>
          ) : null}
        </div>
      ) : null}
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
        data-study-id="energy-chart"
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="[stop-color:var(--color-accent-line)]" stopOpacity="0.22" />
              <stop offset="100%" className="[stop-color:var(--color-accent-line)]" stopOpacity="0" />
            </linearGradient>
          </defs>
          {geometry.ticks.map((tick) => (
            <g key={tick.y}>
              <line x1={PAD.left} x2={width - PAD.right} y1={tick.y} y2={tick.y} strokeWidth="1" className="stroke-separator-border" />
              <text x={PAD.left - 8} y={tick.y + 4} textAnchor="end" className="fill-text-tertiary text-[11px] tabular-nums">
                {formatWatts(Math.round(tick.value))}
              </text>
            </g>
          ))}
          {geometry.expectedY !== null ? (
            <line x1={PAD.left} x2={width - PAD.right} y1={geometry.expectedY} y2={geometry.expectedY} strokeWidth="1.5" strokeDasharray="5 4" className="stroke-border-button-hover" />
          ) : null}
          {geometry.expectedLine ? (
            <path d={geometry.expectedLine} fill="none" strokeWidth="1.5" strokeDasharray="5 4" className="stroke-border-button-hover" />
          ) : null}
          <g className="moveuff-reveal">
            <path d={geometry.area} fill={`url(#${gradientId})`} />
            <path d={geometry.line} fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="stroke-accent-line" />
          </g>
          {axis.map((i) => (
            <text
              key={i}
              x={geometry.pts[i][0]}
              y={height - 8}
              textAnchor={i === series.length - 1 ? "end" : i === 0 ? "start" : "middle"}
              className="fill-text-tertiary text-[11px] tabular-nums"
            >
              {series[i].tick ?? series[i].label}
            </text>
          ))}
          <circle cx={last[0]} cy={last[1]} r="3.5" strokeWidth="2" className="fill-accent-line stroke-background-primary-default" />
          {activePt ? (
            <g pointerEvents="none">
              <line x1={activePt[0]} x2={activePt[0]} y1={PAD.top} y2={height - PAD.bottom} strokeWidth="1" strokeDasharray="3 3" className="stroke-border-button-hover" />
              <circle cx={activePt[0]} cy={activePt[1]} r="4.5" strokeWidth="2" className="fill-accent-line stroke-background-primary-default" />
            </g>
          ) : null}
        </svg>
        {active && activePt ? (
          <div
            className={cx(
              "pointer-events-none absolute -translate-y-full rounded-lg border border-border-button-default bg-background-primary-default px-2 py-2 shadow-dropdown",
              tooltipShift,
            )}
            style={{ left: activePt[0], top: Math.max(activePt[1], PAD.top + 40) - 10 }}
            role="status"
          >
            <span className="flex items-center gap-2 text-body-medium tabular-nums text-text-primary">
              <span className="h-0.5 w-3 rounded-full bg-accent-line" aria-hidden />
              {formatWatts(active.watts)}
            </span>
            {activeExpected !== undefined ? (
              <span className="flex items-center gap-2 text-body-2-regular tabular-nums text-text-secondary">
                <span className="h-0 w-3 border-t-2 border-dashed border-border-button-hover" aria-hidden />
                Esperado {formatWatts(activeExpected)}
              </span>
            ) : null}
            <span className="block whitespace-nowrap text-body-2-regular tabular-nums text-text-tertiary">{active.label}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export interface DailyBar {
  label: string;
  tick: string;
  kWh: number;
  expectedKWh: number;
  partial?: boolean;
}

export function EnergyDailyChart({ days, className, height = H, ariaLabel }: { days: readonly DailyBar[]; className?: string; height?: number; ariaLabel: string }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...days.map((d) => Math.max(d.kWh, d.expectedKWh)), 1));
  const innerW = width - PAD.left - PAD.right;
  const innerH = height - PAD.top - PAD.bottom;
  const slot = innerW / days.length;
  const barW = Math.max(3, slot - 2);
  const y = (kWh: number) => PAD.top + innerH - (kWh / max) * innerH;
  const fit = Math.max(2, Math.floor(width / 64));
  const every = Math.max(1, Math.ceil(days.length / fit));
  const ticks = [0, 0.5, 1].map((t) => ({ y: PAD.top + innerH - t * innerH, value: t * max }));
  const active = hover !== null ? days[hover] : null;
  const activeX = hover !== null ? PAD.left + hover * slot + slot / 2 : 0;

  const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHover(Math.min(days.length - 1, Math.max(0, Math.floor((event.clientX - rect.left - PAD.left) / slot))));
  };
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const current = hover ?? days.length - 1;
    if (event.key === "ArrowLeft") setHover(Math.max(0, current - 1));
    else if (event.key === "ArrowRight") setHover(Math.min(days.length - 1, current + 1));
    else if (event.key === "Home") setHover(0);
    else if (event.key === "End") setHover(days.length - 1);
    else if (event.key === "Escape") setHover(null);
    else return;
    event.preventDefault();
  };
  const tooltipShift = activeX < 90 ? "translate-x-0" : activeX > width - 90 ? "-translate-x-full" : "-translate-x-1/2";

  return (
    <div className={cx("flex w-full flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-2-regular text-text-secondary" aria-hidden>
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-[3px] bg-accent-line" /> Gerado no dia
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-0 w-4 border-t-2 border-dashed border-border-button-hover" /> Esperado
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
        aria-label={`${ariaLabel}. Use as setas para percorrer os dias.`}
        data-study-id="energy-daily-chart"
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden className="block">
          {ticks.map((tick) => (
            <g key={tick.y}>
              <line x1={PAD.left} x2={width - PAD.right} y1={tick.y} y2={tick.y} strokeWidth="1" className="stroke-separator-border" />
              <text x={PAD.left - 8} y={tick.y + 4} textAnchor="end" className="fill-text-tertiary text-[11px] tabular-nums">
                {`${tick.value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kWh`}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const x = PAD.left + i * slot + (slot - barW) / 2;
            const top = y(d.kWh);
            const h = Math.max(0, PAD.top + innerH - top);
            const r = Math.min(4, barW / 2, h);
            return (
              <g key={d.label}>
                <path
                  d={`M${x} ${PAD.top + innerH} V${top + r} Q${x} ${top} ${x + r} ${top} H${x + barW - r} Q${x + barW} ${top} ${x + barW} ${top + r} V${PAD.top + innerH} Z`}
                  className={cx("fill-accent-line transition-opacity duration-150", d.partial && "opacity-45", hover !== null && hover !== i && "opacity-60")}
                />
                <line x1={x - 1} x2={x + barW + 1} y1={y(d.expectedKWh)} y2={y(d.expectedKWh)} strokeWidth="1.5" strokeDasharray="3 2" className="stroke-text-tertiary" />
              </g>
            );
          })}
          {days.map((d, i) =>
            i % every === 0 ? (
              <text key={d.label} x={PAD.left + i * slot + slot / 2} y={height - 8} textAnchor={i === 0 ? "start" : "middle"} className="fill-text-tertiary text-[11px] tabular-nums">
                {d.tick}
              </text>
            ) : null,
          )}
        </svg>
        {active ? (
          <div
            className={cx("pointer-events-none absolute -translate-y-full rounded-lg border border-border-button-default bg-background-primary-default px-2 py-2 shadow-dropdown", tooltipShift)}
            style={{ left: activeX, top: Math.max(y(Math.max(active.kWh, active.expectedKWh)), PAD.top + 40) - 10 }}
            role="status"
          >
            <span className="flex items-center gap-2 text-body-medium tabular-nums text-text-primary">
              <span className="size-2 rounded-[2px] bg-accent-line" aria-hidden />
              {formatKWh(active.kWh)}
            </span>
            <span className="flex items-center gap-2 text-body-2-regular tabular-nums text-text-secondary">
              <span className="h-0 w-3 border-t-2 border-dashed border-border-button-hover" aria-hidden />
              Esperado {formatKWh(active.expectedKWh)}
            </span>
            <span className="block whitespace-nowrap text-body-2-regular tabular-nums text-text-tertiary">
              {active.label}
              {active.partial ? " (até agora)" : ""}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Sparkline({ series, className }: { series: readonly { watts: number }[]; className?: string }) {
  const gradientId = useId();
  const w = 96;
  const h = 32;
  const max = Math.max(...series.map((p) => p.watts)) * 1.1;
  const min = Math.min(...series.map((p) => p.watts)) * 0.9;
  const pts = series.map((p, i) => [(i / (series.length - 1)) * w, h - 2 - ((p.watts - min) / Math.max(1, max - min)) * (h - 4)] as [number, number]);
  const line = smoothPath(pts);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden className={cx("h-8 w-24", className)}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="[stop-color:var(--color-accent-line)]" stopOpacity="0.3" />
          <stop offset="100%" className="[stop-color:var(--color-accent-line)]" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="moveuff-reveal">
        <path d={`${line} L${w} ${h} L0 ${h} Z`} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" strokeWidth="2" strokeLinecap="round" className="stroke-accent-line" />
      </g>
    </svg>
  );
}
