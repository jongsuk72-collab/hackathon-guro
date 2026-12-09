// data/2026_Finance Report_Sample Pilot.xlsx (Sheet1) → src/data/finance-2026.json
// 원본 Sales/Expense 행만 추출합니다. KPI는 앱(src/lib/kpi)에서 계산합니다.
// 사용: npm run data:export  (엑셀 수정 후 Excel에서 한 번 저장된 파일이어야 수식 결과값이 있습니다)
import ExcelJS from "exceljs";
import { writeFileSync } from "node:fs";

const SRC = "data/2026_Finance Report_Sample Pilot.xlsx";
const OUT = "src/data/finance-2026.json";
const YEAR = 2026;
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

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

// 헤더(1행)에서 월 열 찾기
const monthCols = [];
ws.getRow(1).eachCell((cell, col) => {
  const m = MONTHS[String(cell.value).trim()];
  if (m) monthCols.push({ col, period: `${YEAR}-${String(m).padStart(2, "0")}` });
});

// A열 업체명 + B열 Sales/Expense, 추가 KPI 블록의 입력값(거래 시작일·판관비)
const records = [];
const startDates = {};
const toDate = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : null);
let customer = null;
ws.eachRow((row, r) => {
  if (r === 1) return;
  const a = row.getCell(1).value;
  if (typeof a === "string" && a.trim()) customer = a.trim();
  const label = String(row.getCell(2).value ?? "").trim();
  if (label === "KPI" || String(a ?? "").startsWith("KPI")) customer = null;
  if (label.startsWith("거래 시작일") && customer) {
    const d = toDate(row.getCell(3).value);
    if (d) startDates[customer] = d;
    return;
  }
  if (label.startsWith("판관비")) {
    // 업체에 배분되지 않는 공통비 → customer 없는 sga 레코드
    for (const { col, period } of monthCols) {
      const amount = val(row.getCell(col));
      if (amount) records.push({ period, kind: "sga", amount: Math.round(amount), category: "판관비·공통비" });
    }
    return;
  }
  const kind = label === "Sales" ? "revenue" : label === "Expense" ? "cogs" : null;
  if (!customer || !kind) return;
  for (const { col, period } of monthCols) {
    const amount = val(row.getCell(col));
    if (amount == null) continue; // 데이터 없는 달은 제외
    records.push({ period, kind, amount: Math.round(amount), customer });
  }
});

writeFileSync(
  OUT,
  JSON.stringify({ source: SRC, vatIncluded: true, exportedAt: new Date().toISOString(), startDates, records }, null, 2) + "\n",
);
console.log(`${records.length} records, startDates ${JSON.stringify(startDates)} → ${OUT}`);
