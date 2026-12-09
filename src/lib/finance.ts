import raw from "@/data/finance-2026.json";
import {
  customerMargins,
  groupMargins,
  SEGMENT_LABELS,
  monthlySeries,
  ratio,
  summarize,
  type ClosingRecord,
  type MonthlyPoint,
  type PnlSummary,
  type RecordKind,
} from "@/lib/kpi";

export const CUSTOMERS = ["BTL", "HKC"] as const;
export type Customer = (typeof CUSTOMERS)[number];


export const SOURCE = raw.source;

/** 업체별 거래 시작일 (엑셀 '거래 시작일 (입력)' 칸) */
export const START_DATES = raw.startDates as Record<Customer, string>;

/** 특정 월·업체·서비스 수치에 대한 설명 (data/finance-config.json의 notes) */
export interface DataNote {
  period: string;
  customer?: string;
  segment?: string;
  text: string;
}
export const NOTES: DataNote[] = (raw as { notes?: DataNote[] }).notes ?? [];

/** 조건에 맞는 설명 (지정하지 않은 항목은 와일드카드) */
export const noteFor = (period: string, customer?: string, segment?: string) =>
  NOTES.filter(
    (n) =>
      n.period === period &&
      (n.customer == null || customer == null || n.customer === customer) &&
      (n.segment == null || segment == null || n.segment === segment),
  )
    .map((n) => n.text)
    .join(" · ") || null;
const COMPANY_START = Object.values(START_DATES).sort()[0];

type RawRecord = { period: string; kind: string; amount: number; customer?: string; segment?: string; category?: string };

const records: ClosingRecord[] = (raw.records as RawRecord[]).map((r) => ({
  period: r.period,
  kind: r.kind as RecordKind,
  amount: r.amount,
  category: r.category ?? (r.kind === "revenue" ? "Sales" : "Expense"),
  customer: r.customer,
  segment: r.segment,
}));

/** 서비스 부문 (데이터에 있는 것만, 정해진 순서) */
const SEGMENT_ORDER = ["warehouse", "carrier", "customs"];
export const SEGMENTS = [...new Set(records.map((r) => r.segment).filter((s): s is string => !!s))].sort(
  (a, b) => (SEGMENT_ORDER.indexOf(a) + 99) % 99 - ((SEGMENT_ORDER.indexOf(b) + 99) % 99),
);
export const segmentLabel = (s: string) => SEGMENT_LABELS[s] ?? s;

/** 업체 × 서비스 조합 키 */
const pairKey = (r: ClosingRecord) => (r.customer && r.segment ? `${r.customer}|${r.segment}` : undefined);
const pairRows = (rows: ClosingRecord[]) =>
  groupMargins(rows, pairKey)
    .filter((g) => g.key !== "미지정")
    .map((g) => {
      const [customer, segment] = g.key.split("|");
      return { ...g, customer, segment, returnOnCost: ratio(g.margin, g.cost) };
    });

/** 판관비·공통비가 입력되어 있는지 (없으면 영업마진율 = 수익률) */
export const HAS_SGA = records.some((r) => r.kind === "sga");

/* ---------- 운영일수 ---------- */

const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** 해당 월에서 시작일 이후 달력 일수 (말일 포함) */
function activeDays(period: string, start: string) {
  const [y, m] = period.split("-").map(Number);
  const monthStart = Date.UTC(y, m - 1, 1);
  const monthEnd = Date.UTC(y, m, 0);
  const from = Math.max(utc(start), monthStart);
  return Math.max(0, Math.round((monthEnd - from) / DAY) + 1);
}

/** 운영일수 기반 KPI를 덧붙인 월 실적 */
export interface PeriodKpi extends MonthlyPoint {
  days: number;
  /** 이익 ÷ 비용(직접비) */
  returnOnCost: number | null;
  dailyRevenue: number | null;
  /** 일평균 이익 (일별 수익) */
  dailyProfit: number | null;
}

const withDays = (p: MonthlyPoint, days: number): PeriodKpi => ({
  ...p,
  days,
  returnOnCost: ratio(p.grossProfit, p.cogs),
  dailyRevenue: ratio(p.revenue, days),
  dailyProfit: ratio(p.grossProfit, days),
});

/** 누계 요약에 운영일수 기반 KPI 추가 */
export interface CumulativeKpi extends PnlSummary {
  days: number;
  returnOnCost: number | null;
  dailyRevenue: number | null;
  dailyProfit: number | null;
}

const cumulativeWithDays = (s: PnlSummary, days: number): CumulativeKpi => ({
  ...s,
  days,
  returnOnCost: ratio(s.grossProfit, s.cogs),
  dailyRevenue: ratio(s.revenue, days),
  dailyProfit: ratio(s.grossProfit, days),
});

/* ---------- 월별 시리즈 (전체 기간) ---------- */

const total: PeriodKpi[] = monthlySeries(records).map((p) =>
  withDays(p, p.revenue > 0 ? activeDays(p.period, COMPANY_START) : 0),
);
export const PERIODS = total.map((p) => p.period);

const byCustomer = Object.fromEntries(
  CUSTOMERS.map((c) => {
    const series = monthlySeries(records.filter((r) => r.customer === c));
    // 모든 월에 맞춰 정렬 (데이터 없는 달은 null)
    return [
      c,
      PERIODS.map((p) => {
        const point = series.find((s) => s.period === p);
        return point ? withDays(point, activeDays(p, START_DATES[c])) : null;
      }),
    ];
  }),
) as Record<Customer, (PeriodKpi | null)[]>;

/** 서비스별 월 시리즈 (데이터 없는 달은 null) */
const bySegment = Object.fromEntries(
  SEGMENTS.map((s) => {
    const series = monthlySeries(records.filter((r) => r.segment === s));
    return [s, PERIODS.map((p) => series.find((x) => x.period === p) ?? null)];
  }),
) as Record<string, (MonthlyPoint | null)[]>;

/**
 * 기준월(upTo) 대시보드 데이터.
 * - month / previous: 기준월과 전월 실적
 * - cumulative / customers: 첫 달 ~ 기준월 누계와 누계 기반 KPI
 * - total / byCustomer: 전체 기간 월별 (차트용)
 */
export function getFinanceDashboard(upTo: string = PERIODS.at(-1)!) {
  const index = Math.max(PERIODS.indexOf(upTo), 0);
  const period = PERIODS[index];
  const scoped = records.filter((r) => r.period <= period);
  const inRange = total.slice(0, index + 1);

  const cumulative = cumulativeWithDays(
    summarize(scoped),
    inRange.reduce((s, p) => s + p.days, 0),
  );
  const customers = customerMargins(scoped).map((g) => {
    const days = byCustomer[g.key as Customer]?.slice(0, index + 1).reduce((s, p) => s + (p?.days ?? 0), 0) ?? 0;
    return {
      ...g,
      days,
      costRatio: ratio(g.cost, g.revenue),
      returnOnCost: ratio(g.margin, g.cost),
      dailyProfit: ratio(g.margin, days),
      marginShare: ratio(g.margin, cumulative.grossProfit),
    };
  });

  // 기준월 업체별 상세
  const monthCustomers = CUSTOMERS.map((c) => ({ customer: c, point: byCustomer[c][index] }));

  // 서비스별: 기준월 / 누계
  const monthRecords = records.filter((r) => r.period === period);
  const withRoc = <T extends { margin: number; cost: number }>(g: T) => ({ ...g, returnOnCost: ratio(g.margin, g.cost) });
  const monthSegments = groupMargins(monthRecords, (r) => r.segment).filter((g) => g.key !== "미지정").map(withRoc);
  const segments = groupMargins(scoped, (r) => r.segment).filter((g) => g.key !== "미지정").map(withRoc);

  // 업체 × 서비스: 누계(정렬: 수익률 높은 순) + 기준월 값
  const monthPairs = new Map(pairRows(monthRecords).map((g) => [g.key, g]));
  const pairs = pairRows(scoped)
    .map((g) => ({ ...g, month: monthPairs.get(g.key) ?? null }))
    .sort((a, b) => (b.marginRate ?? -Infinity) - (a.marginRate ?? -Infinity));
  const lossMakers = pairs.filter((p) => p.margin < 0);
  // 기준월 단월 적자 조합 (누계는 흑자여도 표시) + 설명
  const monthLossPairs = [...monthPairs.values()]
    .filter((g) => g.margin < 0)
    .map((g) => ({ ...g, note: noteFor(period, g.customer, g.segment) }));

  // 누계 범위 내 원가율 최고 월
  const worst = inRange.reduce((a, b) => ((b.cogsRatio ?? 0) > (a.cogsRatio ?? 0) ? b : a));

  return {
    index,
    period,
    firstPeriod: PERIODS[0],
    month: total[index],
    previous: index > 0 ? total[index - 1] : null,
    monthCustomers,
    cumulative,
    customers,
    worst: { point: worst, index: PERIODS.indexOf(worst.period) },
    monthSegments,
    segments,
    pairs,
    lossMakers,
    monthLossPairs,
    total,
    byCustomer,
    bySegment,
  };
}

export type FinanceDashboard = ReturnType<typeof getFinanceDashboard>;
