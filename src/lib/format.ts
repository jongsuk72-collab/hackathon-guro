/** 1,234,567원 */
export const krw = (v: number) => `${Math.round(v).toLocaleString("ko-KR")}원`;

/** 차트·타일용 축약: 2.8억 / 921만 / 9,500 */
export function krwCompact(v: number) {
  const abs = Math.abs(v);
  if (abs >= 1e8) return `${(v / 1e8).toFixed(abs >= 1e9 ? 0 : 1)}억`;
  if (abs >= 1e4) return `${Math.round(v / 1e4).toLocaleString("ko-KR")}만`;
  return Math.round(v).toLocaleString("ko-KR");
}

/** 0.281 → 28.1% */
export const pct = (v: number | null | undefined, digits = 1) =>
  v == null ? "–" : `${(v * 100).toFixed(digits)}%`;

/** 증감률 0.261 → +26.1% */
export const signedPct = (v: number | null | undefined) =>
  v == null ? "–" : `${v > 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;

/** 비율 차이 0.162 → +16.2%p */
export const signedPp = (v: number | null | undefined) =>
  v == null ? "–" : `${v > 0 ? "+" : ""}${(v * 100).toFixed(1)}%p`;

/** 2026-11 → Nov / 11월 */
export const monthLabel = (period: string) => `${Number(period.slice(5, 7))}월`;
