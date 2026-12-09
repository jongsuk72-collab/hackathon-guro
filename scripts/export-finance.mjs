// data/2026_Finance Report_Sample Pilot.xlsx (Sheet1) → src/data/finance-2026.json
// 업체 × 서비스(Warehouse·Carrier·Customs & Consulting) × 월의 매출·비용 원본만 추출합니다.
// KPI는 앱(src/lib/kpi, src/lib/finance)에서 계산합니다.
// 사용: npm run data:export  (엑셀 수정 후 Excel에서 저장된 파일이어야 수식 결과값이 있습니다)
import ExcelJS from "exceljs";
import { readFileSync, writeFileSync } from "node:fs";

const SRC = "data/2026_Finance Report_Sample Pilot.xlsx";
const CONFIG = "data/finance-config.json";
const OUT = "src/data/finance-2026.json";
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const SEGMENTS = { warehouse: "warehouse", carrier: "carrier", "customs & consulting": "customs" };

const config = JSON.parse(readFileSync(CONFIG, "utf8"));
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(SRC);
const ws = wb.getWorksheet("Sheet1");

const val = (cell) => {
  const v = cell.value;
  if (v == null || v === "") return null;
  if (typeof v === "number") return v;
  if (typeof v === "object" && "result" in v) return typeof v.result === "number" ? v.result : null;
  return null;
};

// 헤더(1행): 월 열과 연도(H1 같은 숫자 셀)
let year = 2026;
const monthCols = [];
ws.getRow(1).eachCell((cell) => {
  const raw = val(cell) ?? cell.value;
  if (typeof raw === "number" && raw > 2000) year = raw;
});
ws.getRow(1).eachCell((cell, col) => {
  const m = MONTHS[String(cell.value).trim()];
  if (m) monthCols.push({ col, period: `${year}-${String(m).padStart(2, "0")}` });
});

// 업체 블록: B열 'Sales'/'Expense' 머리행 아래 들여쓴 서비스 행이 실제 데이터.
// 서비스 행이 없는 블록은 머리행 값을 그대로 사용 (이전 형식 호환).
const leaf = []; // 서비스 행
const heads = []; // 머리행
let customer = null;
let kind = null;
ws.eachRow((row, r) => {
  if (r === 1) return;
  const a = row.getCell(1).value;
  if (typeof a === "string" && a.trim()) customer = a.trim();
  const rawLabel = String(row.getCell(2).value ?? "");
  const label = rawLabel.trim();
  const indented = /^\s/.test(rawLabel) && label !== "";

  if (!indented) {
    kind = label === "Sales" ? "revenue" : label === "Expense" ? "cogs" : null;
    if (!kind || !customer) return;
    for (const { col, period } of monthCols) {
      const amount = val(row.getCell(col));
      if (amount) heads.push({ period, kind, amount: Math.round(amount), customer });
    }
    return;
  }
  if (!kind || !customer) return;
  const segment = SEGMENTS[label.toLowerCase()] ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  for (const { col, period } of monthCols) {
    const amount = val(row.getCell(col));
    if (amount) leaf.push({ period, kind, amount: Math.round(amount), customer, segment });
  }
});

const hasLeaf = new Set(leaf.map((x) => `${x.customer}|${x.kind}`));
const records = [...leaf, ...heads.filter((h) => !hasLeaf.has(`${h.customer}|${h.kind}`))];

// 머리행 합계와 서비스 행 합계가 맞는지 검증
for (const h of heads) {
  if (!hasLeaf.has(`${h.customer}|${h.kind}`)) continue;
  const sum = leaf
    .filter((x) => x.customer === h.customer && x.kind === h.kind && x.period === h.period)
    .reduce((s, x) => s + x.amount, 0);
  if (Math.abs(sum - h.amount) > 2) console.warn(`⚠ ${h.customer} ${h.kind} ${h.period}: 합계 ${h.amount} ≠ 서비스 합 ${sum}`);
}

for (const [period, amount] of Object.entries(config.sga ?? {})) {
  if (amount) records.push({ period, kind: "sga", amount: Math.round(amount), category: "판관비·공통비" });
}

writeFileSync(
  OUT,
  JSON.stringify(
    {
      source: SRC,
      vatIncluded: true,
      exportedAt: new Date().toISOString(),
      startDates: config.startDates,
      notes: config.notes ?? [],
      records,
    },
    null,
    2,
  ) + "\n",
);
const segs = [...new Set(leaf.map((x) => x.segment))];
console.log(`${records.length} records (서비스: ${segs.join(", ")}) → ${OUT}`);
