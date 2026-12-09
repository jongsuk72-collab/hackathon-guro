/** 계정 구분: 매출 / 매출원가(직접원가) / 판관비(간접비) */
export type RecordKind = "revenue" | "cogs" | "sga";

/** 사업 부문 */
export type Segment = "warehouse" | "customs" | "chemical" | "consulting";

export type ClosingStatus = "open" | "closed";

/** 마감 레코드 1행 = 마감월 × 부문 × 업체 × 계정 금액 (spec.md 5. 데이터 항목) */
export interface ClosingRecord {
  /** YYYY-MM */
  period: string;
  kind: RecordKind;
  /** 원 단위 양수 금액 */
  amount: number;
  category: string;
  status?: ClosingStatus;
  /** ISO 8601 */
  updatedAt?: string;
  segment?: Segment;
  customer?: string;
  budget?: number;
}

/** 금액 합계와 그로부터 계산되는 기본 KPI. 비율은 0~1, 계산 불가 시 null */
export interface PnlSummary {
  revenue: number;
  cogs: number;
  sga: number;
  totalCost: number;
  grossProfit: number;
  operatingProfit: number;
  grossMargin: number | null;
  operatingMargin: number | null;
  cogsRatio: number | null;
  sgaRatio: number | null;
  expenseRatio: number | null;
  budget: number | null;
  budgetAchievement: number | null;
}

/** 월별 추세 차트용 한 점 */
export interface MonthlyPoint extends PnlSummary {
  period: string;
  revenueMoM: number | null;
  revenueYoY: number | null;
  revenueYTD: number;
}

/** 업체·부문·비용항목 등 그룹별 막대/도넛 차트용 행 */
export interface GroupRow {
  key: string;
  revenue: number;
  cost: number;
  margin: number;
  marginRate: number | null;
  revenueShare: number | null;
  cumulativeShare: number | null;
}

export type KpiUnit = "currency" | "percent" | "days";
export type ChartKind = "card" | "line" | "bar" | "hbar" | "donut" | "stacked" | "gauge" | "scatter" | "pareto";

export interface KpiDefinition {
  id: string;
  label: string;
  group: "profitability" | "cost" | "customer" | "segment" | "growth" | "extra";
  unit: KpiUnit;
  formula: string;
  /** 높을수록 좋은 지표인지 (증감 색상 판단용) */
  higherIsBetter: boolean;
  charts: ChartKind[];
}

export const SEGMENT_LABELS: Record<Segment, string> = {
  warehouse: "위험물 창고 운영",
  customs: "통관",
  chemical: "화학제품 유통",
  consulting: "물류 컨설팅",
};
