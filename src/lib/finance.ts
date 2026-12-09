import raw from "@/data/finance-2026.json";
import { customerMargins, monthlySeries, summarize, type ClosingRecord, type RecordKind } from "@/lib/kpi";

export const CUSTOMERS = ["BTL", "HKC"] as const;
export type Customer = (typeof CUSTOMERS)[number];

/** 대납료·영세율이 비용에 섞여 비율 해석에 주의가 필요한 업체 */
export const PASS_THROUGH_CUSTOMERS: readonly string[] = ["HKC"];

const records: ClosingRecord[] = raw.records.map((r) => ({
  period: r.period,
  kind: r.kind as RecordKind,
  amount: r.amount,
  category: r.kind === "revenue" ? "Sales" : "Expense",
  customer: r.customer,
}));

export function getFinanceDashboard() {
  const total = monthlySeries(records);
  const periods = total.map((p) => p.period);
  const byCustomer = Object.fromEntries(
    CUSTOMERS.map((c) => {
      const series = monthlySeries(records.filter((r) => r.customer === c));
      // 모든 월에 맞춰 정렬 (데이터 없는 달은 null)
      return [c, periods.map((p) => series.find((s) => s.period === p) ?? null)];
    }),
  ) as Record<Customer, (ReturnType<typeof monthlySeries>[number] | null)[]>;

  const ytd = summarize(records);
  const customers = customerMargins(records).map((g) => ({
    ...g,
    costRatio: g.revenue ? g.cost / g.revenue : null,
    marginShare: ytd.grossProfit ? g.margin / ytd.grossProfit : null,
  }));

  return {
    source: raw.source,
    vatIncluded: raw.vatIncluded,
    periods,
    total,
    byCustomer,
    ytd,
    customers,
    latest: total.at(-1)!,
    previous: total.at(-2) ?? null,
  };
}

export type FinanceDashboard = ReturnType<typeof getFinanceDashboard>;
