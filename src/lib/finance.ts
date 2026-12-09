import raw from "@/data/finance-2026.json";
import {
  customerMargins,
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

/** 대납료·영세율이 비용에 섞여 비율 해석에 주의가 필요한 업체 */
export const PASS_THROUGH_CUSTOMERS: readonly string[] = ["HKC"];

export const SOURCE = raw.source;

/** 업체별 거래 시작일 (엑셀 '거래 시작일 (입력)' 칸) */
export const START_DATES = raw.startDates as Record<Customer, string>;
const COMPANY_START = Object.values(START_DATES).sort()[0];

const records: ClosingRecord[] = (raw.records as { period: string; kind: string; amount: number; customer?: string; category?: string }[]).map(
  (r) => ({
    period: r.period,
    kind: r.kind as RecordKind,
    amount: r.amount,
    category: r.category ?? (r.kind === "revenue" ? "Sales" : "Expense"),
    customer: r.customer,
  }),
);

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
    total,
    byCustomer,
  };
}

export type FinanceDashboard = ReturnType<typeof getFinanceDashboard>;
