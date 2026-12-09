import type { ClosingRecord, GroupRow, MonthlyPoint, PnlSummary } from "./types";

/** 분모가 0이면 null */
export const ratio = (num: number, den: number): number | null =>
  den === 0 ? null : num / den;

const sumBy = (rows: ClosingRecord[], kind: ClosingRecord["kind"]) =>
  rows.reduce((s, r) => (r.kind === kind ? s + r.amount : s), 0);

/** 레코드 집합의 손익 요약과 수익성·원가 KPI */
export function summarize(rows: ClosingRecord[]): PnlSummary {
  const revenue = sumBy(rows, "revenue");
  const cogs = sumBy(rows, "cogs");
  const sga = sumBy(rows, "sga");
  const totalCost = cogs + sga;
  const grossProfit = revenue - cogs;
  const operatingProfit = revenue - totalCost;
  const budgetRows = rows.filter((r) => r.kind === "revenue" && r.budget != null);
  const budget = budgetRows.length ? budgetRows.reduce((s, r) => s + (r.budget ?? 0), 0) : null;

  return {
    revenue,
    cogs,
    sga,
    totalCost,
    grossProfit,
    operatingProfit,
    grossMargin: ratio(grossProfit, revenue),
    operatingMargin: ratio(operatingProfit, revenue),
    cogsRatio: ratio(cogs, revenue),
    sgaRatio: ratio(sga, revenue),
    expenseRatio: ratio(totalCost, revenue),
    budget,
    budgetAchievement:
      budget == null ? null : ratio(budgetRows.reduce((s, r) => s + r.amount, 0), budget),
  };
}

const shiftPeriod = (period: string, months: number) => {
  const [y, m] = period.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

/** 월별 추세 시리즈 (라인·막대 차트용), 마감월 오름차순 */
export function monthlySeries(rows: ClosingRecord[]): MonthlyPoint[] {
  const byPeriod = groupRecords(rows, (r) => r.period);
  const periods = [...byPeriod.keys()].sort();
  const summaries = new Map(periods.map((p) => [p, summarize(byPeriod.get(p)!)]));

  const ytd = new Map<string, number>();
  return periods.map((period) => {
    const s = summaries.get(period)!;
    const year = period.slice(0, 4);
    const acc = (ytd.get(year) ?? 0) + s.revenue;
    ytd.set(year, acc);
    const prev = summaries.get(shiftPeriod(period, -1));
    const lastYear = summaries.get(shiftPeriod(period, -12));
    return {
      ...s,
      period,
      revenueMoM: prev ? ratio(s.revenue - prev.revenue, prev.revenue) : null,
      revenueYoY: lastYear ? ratio(s.revenue - lastYear.revenue, lastYear.revenue) : null,
      revenueYTD: acc,
    };
  });
}

function groupRecords(rows: ClosingRecord[], keyOf: (r: ClosingRecord) => string) {
  const map = new Map<string, ClosingRecord[]>();
  for (const r of rows) {
    const k = keyOf(r);
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return map;
}

/**
 * 그룹별 매출·직접원가·마진 (매출 내림차순, 파레토용 누적 비중 포함).
 * cost는 매출원가(직접원가)만 포함한다. 판관비는 공통비로 보고 배분하지 않는다.
 */
export function groupMargins(
  rows: ClosingRecord[],
  keyOf: (r: ClosingRecord) => string | undefined,
  unassignedLabel = "미지정",
): GroupRow[] {
  const direct = rows.filter((r) => r.kind !== "sga");
  const groups = groupRecords(direct, (r) => keyOf(r) ?? unassignedLabel);
  const total = sumBy(direct, "revenue");

  const result = [...groups.entries()]
    .map(([key, list]) => {
      const revenue = sumBy(list, "revenue");
      const cost = sumBy(list, "cogs");
      return { key, revenue, cost, margin: revenue - cost };
    })
    .sort((a, b) => b.revenue - a.revenue);

  let cum = 0;
  return result.map((g) => {
    cum += g.revenue;
    return {
      ...g,
      marginRate: ratio(g.margin, g.revenue),
      revenueShare: ratio(g.revenue, total),
      cumulativeShare: ratio(cum, total),
    };
  });
}

/** 업체별 마진 */
export const customerMargins = (rows: ClosingRecord[]) => groupMargins(rows, (r) => r.customer);

/** 부문별 매출 비중·마진율 */
export const segmentMargins = (rows: ClosingRecord[]) => groupMargins(rows, (r) => r.segment);

/** 비용 항목별 비중 (도넛·누적 막대용) */
export function costMix(rows: ClosingRecord[]) {
  const costs = rows.filter((r) => r.kind !== "revenue");
  const total = costs.reduce((s, r) => s + r.amount, 0);
  return [...groupRecords(costs, (r) => r.category).entries()]
    .map(([category, list]) => {
      const amount = list.reduce((s, r) => s + r.amount, 0);
      return { category, amount, share: ratio(amount, total) };
    })
    .sort((a, b) => b.amount - a.amount);
}

/** 상위 N개 업체 매출 집중도 */
export function topCustomerConcentration(rows: ClosingRecord[], n = 5): number | null {
  const ranked = customerMargins(rows.filter((r) => r.customer));
  if (ranked.length === 0) return null;
  const total = sumBy(rows, "revenue");
  return ratio(ranked.slice(0, n).reduce((s, g) => s + g.revenue, 0), total);
}

/** 월별 매출 변동계수 (표준편차 ÷ 평균). 3개월 미만이면 null */
export function revenueVolatility(series: Pick<MonthlyPoint, "revenue">[]): number | null {
  if (series.length < 3) return null;
  const values = series.map((p) => p.revenue);
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  return ratio(Math.sqrt(variance), mean);
}

/** 기간 필터 (YYYY-MM 포함 범위) */
export const inPeriod = (rows: ClosingRecord[], from: string, to: string) =>
  rows.filter((r) => r.period >= from && r.period <= to);
