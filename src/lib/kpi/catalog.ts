import type { KpiDefinition } from "./types";

/** spec.md 3.4 KPI 정의 테이블과 1:1 대응. 화면에서 라벨·단위·차트 선택에 사용 */
export const KPI_CATALOG: KpiDefinition[] = [
  // 수익성
  { id: "grossProfit", label: "매출총이익", group: "profitability", unit: "currency", formula: "매출 − 매출원가", higherIsBetter: true, charts: ["card", "bar"] },
  { id: "grossMargin", label: "매출총이익률", group: "profitability", unit: "percent", formula: "(매출 − 매출원가) ÷ 매출", higherIsBetter: true, charts: ["line"] },
  { id: "operatingProfit", label: "영업이익", group: "profitability", unit: "currency", formula: "매출 − 매출원가 − 판관비", higherIsBetter: true, charts: ["card", "bar"] },
  { id: "operatingMargin", label: "영업마진율", group: "profitability", unit: "percent", formula: "(매출 − 비용 − 판관비) ÷ 매출", higherIsBetter: true, charts: ["card", "line"] },
  { id: "returnOnCost", label: "비용대비 수익률", group: "profitability", unit: "percent", formula: "이익 ÷ 비용(직접비)", higherIsBetter: true, charts: ["card", "line"] },
  { id: "dailyProfit", label: "일평균 이익 (일별 수익)", group: "profitability", unit: "currency", formula: "이익 ÷ 운영일수", higherIsBetter: true, charts: ["card", "line"] },
  { id: "dailyRevenue", label: "일평균 매출", group: "growth", unit: "currency", formula: "매출 ÷ 운영일수", higherIsBetter: true, charts: ["card"] },
  { id: "operatingDays", label: "운영일수", group: "growth", unit: "days", formula: "거래 시작일 ~ 해당 월 말일 달력 일수 (데이터 있는 달)", higherIsBetter: true, charts: ["card"] },
  // 원가·비용
  { id: "cogsRatio", label: "원가율", group: "cost", unit: "percent", formula: "매출원가 ÷ 매출", higherIsBetter: false, charts: ["line"] },
  { id: "sgaRatio", label: "판관비율", group: "cost", unit: "percent", formula: "판관비 ÷ 매출", higherIsBetter: false, charts: ["line"] },
  { id: "expenseRatio", label: "지출 비율", group: "cost", unit: "percent", formula: "(매출원가 + 판관비) ÷ 매출", higherIsBetter: false, charts: ["card"] },
  { id: "costMix", label: "비용 항목별 비중", group: "cost", unit: "percent", formula: "항목별 지출 ÷ 전체 지출", higherIsBetter: false, charts: ["donut", "stacked"] },
  // 업체별
  { id: "customerRevenue", label: "업체별 매출", group: "customer", unit: "currency", formula: "업체별 매출 합계", higherIsBetter: true, charts: ["hbar"] },
  { id: "customerMargin", label: "업체별 마진", group: "customer", unit: "currency", formula: "업체별 매출 − 업체별 직접원가", higherIsBetter: true, charts: ["hbar"] },
  { id: "customerMarginRate", label: "업체별 마진율", group: "customer", unit: "percent", formula: "업체별 마진 ÷ 업체별 매출", higherIsBetter: true, charts: ["hbar", "scatter"] },
  { id: "customerShare", label: "업체별 매출 비중", group: "customer", unit: "percent", formula: "업체 매출 ÷ 전체 매출", higherIsBetter: false, charts: ["donut", "pareto"] },
  { id: "topCustomerConcentration", label: "상위 업체 집중도", group: "customer", unit: "percent", formula: "상위 N개 업체 매출 ÷ 전체 매출", higherIsBetter: false, charts: ["card", "pareto"] },
  // 부문별
  { id: "segmentShare", label: "부문별 매출 비중", group: "segment", unit: "percent", formula: "부문 매출 ÷ 전체 매출", higherIsBetter: false, charts: ["donut", "stacked"] },
  { id: "segmentMarginRate", label: "부문별 마진율", group: "segment", unit: "percent", formula: "(부문 매출 − 부문 원가) ÷ 부문 매출", higherIsBetter: true, charts: ["bar"] },
  // 서비스(창고·운송·통관·컨설팅)
  { id: "segmentRevenue", label: "서비스별 매출", group: "segment", unit: "currency", formula: "서비스별 매출 합계", higherIsBetter: true, charts: ["donut", "stacked"] },
  { id: "segmentReturnOnCost", label: "서비스별 비용대비 수익률", group: "segment", unit: "percent", formula: "서비스 이익 ÷ 서비스 비용", higherIsBetter: true, charts: ["bar"] },
  { id: "pairMarginRate", label: "업체 × 서비스 수익률", group: "segment", unit: "percent", formula: "(업체·서비스 매출 − 비용) ÷ 매출", higherIsBetter: true, charts: ["hbar"] },
  { id: "lossMakingPairs", label: "적자 업체·서비스", group: "segment", unit: "currency", formula: "누계 이익 < 0 인 업체·서비스 조합", higherIsBetter: false, charts: ["card"] },
  // 성장·안정성
  { id: "revenueMoM", label: "전월 대비 매출 성장률", group: "growth", unit: "percent", formula: "(당월 − 전월) ÷ 전월", higherIsBetter: true, charts: ["card", "line"] },
  { id: "revenueYoY", label: "전년 동월 대비 성장률", group: "growth", unit: "percent", formula: "(당월 − 전년 동월) ÷ 전년 동월", higherIsBetter: true, charts: ["card"] },
  { id: "revenueYTD", label: "연 누적 매출", group: "growth", unit: "currency", formula: "당해 1월 ~ 당월 매출 합계", higherIsBetter: true, charts: ["line"] },
  { id: "revenueVolatility", label: "월별 매출 변동폭", group: "growth", unit: "percent", formula: "월 매출 표준편차 ÷ 평균", higherIsBetter: false, charts: ["card"] },
  { id: "budgetAchievement", label: "예산 대비 실적", group: "growth", unit: "percent", formula: "실적 매출 ÷ 예산 매출", higherIsBetter: true, charts: ["gauge", "bar"] },
  // 데이터 포함 시
  { id: "dso", label: "매출채권 회전일수", group: "extra", unit: "days", formula: "기말 미수금 ÷ 매출 × 기간 일수", higherIsBetter: false, charts: ["card"] },
  { id: "dpo", label: "매입채무 회전일수", group: "extra", unit: "days", formula: "기말 미지급금 ÷ 매출원가 × 기간 일수", higherIsBetter: true, charts: ["card"] },
];

export const getKpi = (id: string) => KPI_CATALOG.find((k) => k.id === id);
