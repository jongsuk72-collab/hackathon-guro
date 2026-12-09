"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { krw, krwCompact, pct } from "@/lib/format";

/** 서버 컴포넌트에서 함수를 넘길 수 없으므로 단위로 포맷을 고른다 */
export type Unit = "krw" | "pct";
const FORMATS: Record<Unit, { format: (v: number) => string; axis: (v: number) => string }> = {
  krw: { format: krw, axis: krwCompact },
  pct: { format: (v) => pct(v), axis: (v) => pct(v, 0) },
};

/* ---------- 공통 ---------- */

export interface Series {
  key: string;
  label: string;
  /** CSS 색상 (var(--series-n)) */
  color: string;
  /** 월별 값, 데이터 없는 달은 null */
  values: (number | null)[];
}

const PAD = { top: 20, right: 12, bottom: 26, left: 44 };
const HEIGHT = 220;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** 0부터 시작하는 깔끔한 눈금 */
function niceTicks(max: number, count = 4) {
  if (max <= 0) return [0];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(v);
  if (ticks.at(-1)! < max) ticks.push(ticks.at(-1)! + step);
  return ticks;
}

export function Legend({ items }: { items: { label: string; color: string; line?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={i.line ? "h-0.5 w-3.5 rounded-full" : "size-2.5 rounded-sm"}
            style={{ background: i.color }}
          />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

function Tooltip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  const W = 168;
  const left = Math.min(Math.max(x - W / 2, 0), Math.max(width - W, 0));
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
      style={{ left, width: W }}
    >
      {children}
    </div>
  );
}

function TooltipRow({ color, label, value }: { color?: string; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 py-0.5">
      <span className="flex items-center gap-1.5 text-ink-2">
        {color && <span aria-hidden className="size-2 rounded-sm" style={{ background: color }} />}
        {label}
      </span>
      <span className="font-medium tabular-nums text-ink">{value}</span>
    </div>
  );
}

function YAxis({ ticks, y, innerW, format }: { ticks: number[]; y: (v: number) => number; innerW: number; format: (v: number) => string }) {
  return (
    <g>
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={PAD.left}
            x2={PAD.left + innerW}
            y1={y(t)}
            y2={y(t)}
            stroke={t === 0 ? "var(--axis)" : "var(--grid)"}
            strokeWidth={1}
            shapeRendering="crispEdges"
          />
          <text x={PAD.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--text-secondary)" className="tabular-nums">
            {format(t)}
          </text>
        </g>
      ))}
    </g>
  );
}

function XLabels({ labels, cx, selected }: { labels: string[]; cx: (i: number) => number; selected?: number }) {
  return (
    <g>
      {labels.map((l, i) => (
        <text key={l} x={cx(i)} y={HEIGHT - 8} textAnchor="middle" fontSize={11} fontWeight={i === selected ? 700 : 400} fill={i === selected ? "var(--text-primary)" : "var(--text-secondary)"}>
          {l}
        </text>
      ))}
    </g>
  );
}

/* ---------- 누적 세로 막대 ---------- */

export function StackedColumnChart({
  labels,
  series,
  unit,
  ariaLabel,
  selected,
  onSelect,
}: {
  labels: string[];
  series: Series[];
  unit: Unit;
  ariaLabel: string;
  /** 강조할 월 인덱스 */
  selected?: number;
  /** 막대·점 클릭 시 월 선택 */
  onSelect?: (index: number) => void;
}) {
  const { format, axis: formatAxis } = FORMATS[unit];
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const totals = labels.map((_, i) => series.reduce((s, se) => s + (se.values[i] ?? 0), 0));
  const ticks = niceTicks(Math.max(...totals));
  const yMax = ticks.at(-1)!;
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const band = innerW / labels.length;
  const cx = (i: number) => PAD.left + band * (i + 0.5);
  const barW = Math.min(24, band * 0.5);
  const GAP = 2;
  const R = 4;

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={ariaLabel}>
          <YAxis ticks={ticks} y={y} innerW={innerW} format={formatAxis} />
          {labels.map((_, i) => {
            let base = 0;
            const present = series.map((s) => s.values[i] ?? 0);
            const topIdx = present.findLastIndex((v) => v > 0);
            return (
              <g key={i} opacity={(hover ?? selected) == null || (hover ?? selected) === i ? 1 : 0.45}>
                {series.map((s, si) => {
                  const v = present[si];
                  if (v <= 0) return null;
                  const y0 = y(base) - (base > 0 ? GAP : 0);
                  base += v;
                  const y1 = y(base);
                  const h = Math.max(y0 - y1, 0);
                  const x = cx(i) - barW / 2;
                  if (si !== topIdx) return <rect key={s.key} x={x} y={y1} width={barW} height={h} fill={s.color} />;
                  const r = Math.min(R, h);
                  return (
                    <path
                      key={s.key}
                      fill={s.color}
                      d={`M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + barW - r} Q${x + barW},${y1} ${x + barW},${y1 + r} V${y0} Z`}
                    />
                  );
                })}
                {totals[i] > 0 && (
                  <text x={cx(i)} y={y(totals[i]) - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--text-primary)" className="tabular-nums">
                    {formatAxis(totals[i])}
                  </text>
                )}
              </g>
            );
          })}
          <XLabels labels={labels} cx={cx} selected={selected} />
          {/* 히트 영역: 막대보다 넓은 밴드 전체 */}
          {labels.map((_, i) => (
            <rect
              key={i}
              x={PAD.left + band * i}
              y={PAD.top}
              width={band}
              height={innerH + PAD.bottom}
              fill="transparent"
              onPointerEnter={() => setHover(i)}
              onPointerDown={() => setHover(i)}
              onClick={() => onSelect?.(i)}
              style={onSelect ? { cursor: "pointer" } : undefined}
            />
          ))}
        </svg>
      )}
      {hover != null && totals[hover] > 0 && (
        <Tooltip x={cx(hover)} width={width}>
          <p className="mb-1 font-semibold text-ink">{labels[hover]}</p>
          {series.map((s) => (
            <TooltipRow key={s.key} color={s.color} label={s.label} value={s.values[hover] == null ? "–" : format(s.values[hover]!)} />
          ))}
          <div className="mt-1 border-t border-line pt-1">
            <TooltipRow label="합계" value={format(totals[hover])} />
          </div>
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- 선 차트 ---------- */

export function LineChart({
  labels,
  series,
  unit,
  ariaLabel,
  selected,
  onSelect,
}: {
  labels: string[];
  series: Series[];
  unit: Unit;
  ariaLabel: string;
  /** 강조할 월 인덱스 */
  selected?: number;
  /** 막대·점 클릭 시 월 선택 */
  onSelect?: (index: number) => void;
}) {
  const { format, axis: formatAxis } = FORMATS[unit];
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const ticks = niceTicks(Math.max(...all, 0));
  const yMax = ticks.at(-1)!;
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const band = innerW / labels.length;
  const cx = (i: number) => PAD.left + band * (i + 0.5);

  /** null에서 끊기는 선분 경로 */
  const path = (values: (number | null)[]) => {
    let d = "";
    let pen = false;
    values.forEach((v, i) => {
      if (v == null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${cx(i)},${y(v)} `;
      pen = true;
    });
    return d;
  };

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={ariaLabel}>
          <YAxis ticks={ticks} y={y} innerW={innerW} format={formatAxis} />
          {selected != null && (
            <rect x={PAD.left + band * selected} y={PAD.top} width={band} height={innerH} fill="var(--grid)" opacity={0.6} />
          )}
          {hover != null && (
            <line x1={cx(hover)} x2={cx(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--axis)" strokeWidth={1} />
          )}
          {series.map((s) => (
            <g key={s.key}>
              <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {s.values.map((v, i) =>
                v == null ? null : (
                  <circle
                    key={i}
                    cx={cx(i)}
                    cy={y(v)}
                    r={hover === i ? 5 : 4}
                    fill={s.color}
                    stroke="var(--surface-1)"
                    strokeWidth={2}
                  />
                ),
              )}
            </g>
          ))}
          <XLabels labels={labels} cx={cx} selected={selected} />
          {labels.map((_, i) => (
            <rect
              key={i}
              x={PAD.left + band * i}
              y={PAD.top}
              width={band}
              height={innerH + PAD.bottom}
              fill="transparent"
              onPointerEnter={() => setHover(i)}
              onPointerDown={() => setHover(i)}
              onClick={() => onSelect?.(i)}
              style={onSelect ? { cursor: "pointer" } : undefined}
            />
          ))}
        </svg>
      )}
      {hover != null && (
        <Tooltip x={cx(hover)} width={width}>
          <p className="mb-1 font-semibold text-ink">{labels[hover]}</p>
          {series.map((s) => (
            <TooltipRow key={s.key} color={s.color} label={s.label} value={s.values[hover] == null ? "–" : format(s.values[hover]!)} />
          ))}
        </Tooltip>
      )}
    </div>
  );
}

/* ---------- 비중 막대 (tall segmented bar) ---------- */

export function SegmentedBar({
  parts,
  ariaLabel,
}: {
  parts: { key: string; label: string; color: string; share: number; detail: string }[];
  ariaLabel: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const active = parts.find((p) => p.key === hover);
  return (
    <div className="relative">
      <div className="flex h-7 gap-0.5" role="img" aria-label={ariaLabel} onPointerLeave={() => setHover(null)}>
        {parts
          .filter((p) => p.share > 0)
          .map((p) => (
            <div
              key={p.key}
              className="flex items-center rounded px-2 text-xs font-semibold text-white"
              style={{ width: `${p.share * 100}%`, background: p.color }}
              onPointerEnter={() => setHover(p.key)}
              onPointerDown={() => setHover(p.key)}
            >
              {p.share >= 0.12 && `${(p.share * 100).toFixed(1)}%`}
            </div>
          ))}
      </div>
      <p className="mt-1.5 h-4 text-xs text-ink-2">{active ? `${active.label} · ${active.detail}` : " "}</p>
    </div>
  );
}
