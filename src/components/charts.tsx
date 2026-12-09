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

/* ---------- 도넛 (전체 → 부분, ≤ 4 조각) ---------- */

export interface DonutPart {
  key: string;
  label: string;
  color: string;
  value: number;
}

const polar = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;

/** 시작~끝 각도(라디안, 12시 = -π/2)의 도넛 조각 경로 */
function arcPath(cx: number, cy: number, r: number, t: number, a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  const [x2, y2] = polar(cx, cy, r - t, a1);
  const [x3, y3] = polar(cx, cy, r - t, a0);
  return `M${x0},${y0} A${r},${r} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r - t},${r - t} 0 ${large} 0 ${x3},${y3} Z`;
}

export function DonutChart({
  parts,
  centerLabel,
  centerValue,
  unit,
  ariaLabel,
}: {
  parts: DonutPart[];
  centerLabel: string;
  centerValue: string;
  unit: Unit;
  ariaLabel: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const { format } = FORMATS[unit];
  const total = parts.reduce((s, p) => s + Math.max(p.value, 0), 0);
  const SIZE = 168;
  const R = SIZE / 2;
  const T = 22;
  const active = parts.find((p) => p.key === hover);

  // 누적 각도 (렌더 중 변수 재할당 없이 계산)
  const positive = parts.filter((p) => p.value > 0);
  const segments = positive.map((p, i) => {
    const before = positive.slice(0, i).reduce((s, q) => s + q.value, 0);
    const a0 = -Math.PI / 2 + (before / total) * Math.PI * 2;
    const a1 = a0 + (p.value / total) * Math.PI * 2;
    return { ...p, a0, a1, share: p.value / total };
  });

  return (
    <div className="flex flex-col items-center gap-3">
      <svg width={SIZE} height={SIZE} role="img" aria-label={ariaLabel} onPointerLeave={() => setHover(null)}>
        {total === 0 && <circle cx={R} cy={R} r={R - T / 2} fill="none" stroke="var(--grid)" strokeWidth={T} />}
        {segments.map((s) =>
          segments.length === 1 ? (
            <circle key={s.key} cx={R} cy={R} r={R - T / 2} fill="none" stroke={s.color} strokeWidth={T} />
          ) : (
            <path
              key={s.key}
              d={arcPath(R, R, R, T, s.a0, s.a1)}
              fill={s.color}
              stroke="var(--surface-1)"
              strokeWidth={2}
              opacity={hover == null || hover === s.key ? 1 : 0.45}
              onPointerEnter={() => setHover(s.key)}
              onPointerDown={() => setHover(s.key)}
            />
          ),
        )}
        <text x={R} y={R - 8} textAnchor="middle" fontSize={11} fill="var(--text-secondary)">
          {active ? active.label : centerLabel}
        </text>
        <text x={R} y={R + 14} textAnchor="middle" fontSize={18} fontWeight={700} fill="var(--text-primary)">
          {active ? pct(active.value / total) : centerValue}
        </text>
      </svg>
      <ul className="w-full space-y-1 text-xs">
        {parts.map((p) => (
          <li
            key={p.key}
            className="flex items-center justify-between gap-2"
            onPointerEnter={() => setHover(p.key)}
            onPointerLeave={() => setHover(null)}
          >
            <span className="flex items-center gap-1.5 text-ink-2">
              <span aria-hidden className="size-2.5 rounded-sm" style={{ background: p.color }} />
              {p.label}
            </span>
            <span className="tabular-nums text-ink">
              {format(p.value)} <span className="text-ink-2">· {total ? pct(p.value / total) : "–"}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- 속도계 게이지 (비율 하나 + 기준 눈금) ---------- */

export function Gauge({
  value,
  label,
  reference,
  referenceLabel,
  min = 0,
  max = 1,
  caption,
}: {
  value: number | null;
  label: string;
  /** 비교 기준 눈금 (예: 누계 값) */
  reference?: number | null;
  referenceLabel?: string;
  min?: number;
  max?: number;
  caption?: string;
}) {
  const W = 200;
  const R = 82;
  const T = 16;
  const cx = W / 2;
  const cy = R + 8;
  const clamp = (v: number) => Math.min(Math.max((v - min) / (max - min), 0), 1);
  // 왼쪽(π) → 오른쪽(2π) 반원
  const ang = (v: number) => Math.PI + clamp(v) * Math.PI;
  const arc = (a0: number, a1: number) => {
    const [x0, y0] = polar(cx, cy, R - T / 2, a0);
    const [x1, y1] = polar(cx, cy, R - T / 2, a1);
    return `M${x0},${y0} A${R - T / 2},${R - T / 2} 0 0 1 ${x1},${y1}`;
  };
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => min + f * (max - min));

  return (
    <figure className="flex min-w-0 flex-col items-center">
      <svg viewBox={`0 0 ${W} ${cy + 30}`} className="h-auto w-full max-w-[200px]" role="img" aria-label={`${label} ${pct(value)}${reference != null ? `, ${referenceLabel} ${pct(reference)}` : ""}`}>
        {/* 트랙(같은 계열의 옅은 단계) */}
        <path d={arc(Math.PI, 2 * Math.PI)} fill="none" stroke="var(--gauge-track)" strokeWidth={T} strokeLinecap="round" />
        {value != null && value > min && (
          <path d={arc(Math.PI, ang(value))} fill="none" stroke="var(--gauge-fill)" strokeWidth={T} strokeLinecap="round" />
        )}
        {/* 눈금 */}
        {ticks.map((t) => {
          const [x0, y0] = polar(cx, cy, R + 3, ang(t));
          const [x1, y1] = polar(cx, cy, R + 7, ang(t));
          return <line key={t} x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--axis)" strokeWidth={1} />;
        })}
        {/* 기준(누계) 눈금 */}
        {reference != null && (
          <g>
            {(() => {
              const [x0, y0] = polar(cx, cy, R - T - 3, ang(reference));
              const [x1, y1] = polar(cx, cy, R + 3, ang(reference));
              return <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--text-primary)" strokeWidth={2} strokeLinecap="round" />;
            })()}
          </g>
        )}
        {/* 바늘 */}
        {value != null && (
          <g>
            {(() => {
              const [x, y] = polar(cx, cy, R - T - 8, ang(value));
              return <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--text-primary)" strokeWidth={2.5} strokeLinecap="round" />;
            })()}
            <circle cx={cx} cy={cy} r={5} fill="var(--text-primary)" stroke="var(--surface-1)" strokeWidth={2} />
          </g>
        )}
        <text x={cx - R + T / 2} y={cy + 18} textAnchor="middle" fontSize={10} fill="var(--text-secondary)">
          {pct(min, 0)}
        </text>
        <text x={cx + R - T / 2} y={cy + 18} textAnchor="middle" fontSize={10} fill="var(--text-secondary)">
          {pct(max, 0)}
        </text>
      </svg>
      <figcaption className="-mt-2 text-center">
        <p className="text-2xl font-semibold">{pct(value)}</p>
        <p className="text-xs font-medium">{label}</p>
        {reference != null && (
          <p className="mt-0.5 flex items-center justify-center gap-1 text-[11px] text-ink-2">
            <span aria-hidden className="inline-block h-2.5 w-0.5 rounded-full bg-ink" />
            {referenceLabel} {pct(reference)}
          </p>
        )}
        {caption && <p className="text-[11px] text-ink-2">{caption}</p>}
      </figcaption>
    </figure>
  );
}

/* ---------- 수익률 막대 목록 (음수 지원, 0 기준선) ---------- */

export interface MarginRow {
  key: string;
  label: string;
  sublabel?: string;
  color: string;
  /** 비율 (0.35 = 35%) */
  value: number | null;
  /** 오른쪽에 함께 보일 금액 텍스트 */
  amount: string;
  /** 보조 정보 (예: 이번 달 값) */
  note?: string;
  /** 수치에 대한 설명 (예: 미정산분 반영) */
  annotation?: string | null;
}

export function MarginBars({ rows, ariaLabel }: { rows: MarginRow[]; ariaLabel: string }) {
  const values = rows.map((r) => r.value ?? 0);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const zero = (-min / span) * 100; // 0 기준선 위치(%)

  return (
    <ul className="flex flex-col gap-3" aria-label={ariaLabel}>
      {rows.map((r) => {
        const v = r.value ?? 0;
        const negative = v < 0;
        const left = negative ? zero - (-v / span) * 100 : zero;
        const width = (Math.abs(v) / span) * 100;
        return (
          <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
            <span className="flex min-w-0 items-center gap-1.5 text-sm">
              <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: r.color }} />
              <span className="truncate font-medium">{r.label}</span>
              {r.sublabel && <span className="shrink-0 text-xs text-ink-2">{r.sublabel}</span>}
              {negative && (
                <span className="shrink-0 rounded px-1 text-[10px] font-semibold text-white" style={{ background: "var(--critical)" }}>
                  ▼ 적자
                </span>
              )}
            </span>
            <span className="text-right text-sm font-semibold tabular-nums">{r.value == null ? "–" : pct(r.value)}</span>
            <div className="relative col-span-2 h-2.5 rounded-full" style={{ background: "var(--grid)" }}>
              <span aria-hidden className="absolute inset-y-[-3px] w-px" style={{ left: `${zero}%`, background: "var(--axis)" }} />
              <span
                className="absolute inset-y-0 rounded-full"
                style={{ left: `${left}%`, width: `${width}%`, background: r.color }}
              />
            </div>
            <span className="col-span-2 flex justify-between text-[11px] text-ink-2 tabular-nums">
              <span>{r.amount}</span>
              {r.note && <span>{r.note}</span>}
            </span>
            {r.annotation && (
              <span className="col-span-2 text-[11px] font-medium" style={{ color: "var(--text-primary)" }}>
                ※ {r.annotation}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
