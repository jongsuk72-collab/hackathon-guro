import type { ReactNode } from "react";
import { Legend, LineChart, SegmentedBar, StackedColumnChart } from "@/components/charts";
import { CUSTOMERS, getFinanceDashboard, PASS_THROUGH_CUSTOMERS } from "@/lib/finance";
import { krw, krwCompact, monthLabel, pct, signedPct, signedPp } from "@/lib/format";

const COLOR: Record<string, string> = {
  BTL: "var(--series-1)",
  HKC: "var(--series-2)",
  전체: "var(--series-3)",
};

const passLabel = (c: string) => (PASS_THROUGH_CUSTOMERS.includes(c) ? `${c} (대납료 포함)` : c);

export default function Home() {
  const d = getFinanceDashboard();
  const labels = d.periods.map(monthLabel);
  const { latest, previous, ytd } = d;
  const first = monthLabel(d.periods[0]);
  const last = monthLabel(latest.period);
  const year = latest.period.slice(0, 4);

  // 원가율 최고 월 (인사이트용)
  const worst = d.total.reduce((a, b) => ((b.cogsRatio ?? 0) > (a.cogsRatio ?? 0) ? b : a));
  const worstIdx = d.periods.indexOf(worst.period);

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6 sm:py-10 [&>*]:min-w-0">
      <header className="flex flex-col gap-1 px-1">
        <p className="text-xs font-medium text-ink-2">새온 · 월말 마감 현황</p>
        <h1 className="text-xl font-bold tracking-tight">
          {year}년 {first}–{last} 실적
        </h1>
        <p className="text-xs text-ink-2">
          최신 마감월 {last} · 금액은 부가세 포함 기준 · {year}년 12월 미입력
        </p>
      </header>

      {/* 누계 요약 */}
      <Card>
        <p className="text-sm text-ink-2">누계 이익 ({first}–{last})</p>
        <p className="mt-1 text-5xl font-semibold tracking-tight">{krwCompact(ytd.grossProfit)}원</p>
        <p className="mt-1 text-xs tabular-nums text-ink-2">{krw(ytd.grossProfit)}</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
          <Stat label="누계 매출" value={`${krwCompact(ytd.revenue)}원`} />
          <Stat label="누계 비용" value={`${krwCompact(ytd.totalCost)}원`} />
          <Stat label="수익률" value={pct(ytd.grossMargin)} />
          <Stat label="원가율" value={pct(ytd.cogsRatio)} />
        </dl>
      </Card>

      {/* 최신 월 */}
      <Card title={`${last} 실적`} subtitle={previous ? `${monthLabel(previous.period)} 대비` : undefined}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
          <Stat
            label="매출"
            value={`${krwCompact(latest.revenue)}원`}
            delta={previous && <Delta value={latest.revenueMoM} text={signedPct(latest.revenueMoM)} higherIsBetter />}
          />
          <Stat
            label="이익"
            value={`${krwCompact(latest.grossProfit)}원`}
            delta={
              previous && (
                <Delta
                  value={latest.grossProfit - previous.grossProfit}
                  text={signedPct(previous.grossProfit ? latest.grossProfit / previous.grossProfit - 1 : null)}
                  higherIsBetter
                />
              )
            }
          />
          <Stat
            label="수익률"
            value={pct(latest.grossMargin)}
            delta={
              previous && (
                <Delta
                  value={diff(latest.grossMargin, previous.grossMargin)}
                  text={signedPp(diff(latest.grossMargin, previous.grossMargin))}
                  higherIsBetter
                />
              )
            }
          />
          <Stat
            label="원가율"
            value={pct(latest.cogsRatio)}
            delta={
              previous && (
                <Delta
                  value={diff(latest.cogsRatio, previous.cogsRatio)}
                  text={signedPp(diff(latest.cogsRatio, previous.cogsRatio))}
                  higherIsBetter={false}
                />
              )
            }
          />
        </dl>
      </Card>

      {/* 인사이트 */}
      <div className="flex gap-2.5 rounded-xl border border-line bg-surface p-4 text-sm">
        <span aria-hidden className="mt-0.5 text-base leading-none" style={{ color: "var(--warning)" }}>
          ▲
        </span>
        <p>
          <span className="font-semibold">{monthLabel(worst.period)} 원가율 {pct(worst.cogsRatio)}로 최고</span>
          <span className="text-ink-2">
            {" "}
            (BTL {pct(d.byCustomer.BTL[worstIdx]?.cogsRatio)}, HKC {pct(d.byCustomer.HKC[worstIdx]?.cogsRatio)}).
            HKC는 비용에 대납료·영세율 항목이 섞여 있어 비율보다 이익 금액 추이를 함께 보세요.
          </span>
        </p>
      </div>

      {/* 월별 매출 */}
      <Card title="월별 매출" subtitle="업체별 누적, 막대 위 숫자는 합계">
        <Legend items={CUSTOMERS.map((c) => ({ label: c, color: COLOR[c] }))} />
        <StackedColumnChart
          ariaLabel="월별 업체별 매출 누적 막대 차트"
          labels={labels}
          series={CUSTOMERS.map((c) => ({
            key: c,
            label: c,
            color: COLOR[c],
            values: d.byCustomer[c].map((p) => p?.revenue ?? null),
          }))}
          unit="krw"
        />
      </Card>

      {/* 월별 수익률 */}
      <Card title="월별 수익률" subtitle="이익 ÷ 매출">
        <Legend
          items={[
            ...CUSTOMERS.map((c) => ({ label: passLabel(c), color: COLOR[c], line: true })),
            { label: "전체", color: COLOR["전체"], line: true },
          ]}
        />
        <LineChart
          ariaLabel="월별 업체별 수익률 선 차트"
          labels={labels}
          series={[
            ...CUSTOMERS.map((c) => ({
              key: c,
              label: c,
              color: COLOR[c],
              values: d.byCustomer[c].map((p) => p?.grossMargin ?? null),
            })),
            { key: "total", label: "전체", color: COLOR["전체"], values: d.total.map((p) => p.grossMargin) },
          ]}
          unit="pct"
        />
      </Card>

      {/* 업체별 */}
      <Card title="업체별 현황" subtitle={`${first}–${last} 누계`}>
        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-1.5 text-xs text-ink-2">매출 비중</p>
            <SegmentedBar
              ariaLabel={d.customers.map((c) => `${c.key} 매출 비중 ${pct(c.revenueShare)}`).join(", ")}
              parts={d.customers.map((c) => ({
                key: c.key,
                label: c.key,
                color: COLOR[c.key],
                share: c.revenueShare ?? 0,
                detail: krw(c.revenue),
              }))}
            />
          </div>
          <div>
            <p className="mb-1.5 text-xs text-ink-2">이익 기여도</p>
            <SegmentedBar
              ariaLabel={d.customers.map((c) => `${c.key} 이익 기여도 ${pct(c.marginShare)}`).join(", ")}
              parts={d.customers.map((c) => ({
                key: c.key,
                label: c.key,
                color: COLOR[c.key],
                share: c.marginShare ?? 0,
                detail: krw(c.margin),
              }))}
            />
          </div>
          <Legend items={d.customers.map((c) => ({ label: c.key, color: COLOR[c.key] }))} />
        </div>

        <Table
          className="mt-5"
          head={["업체", "매출", "비용", "이익", "수익률", "원가율"]}
          rows={d.customers.map((c) => [
            <Name key="n" color={COLOR[c.key]} name={c.key} note={PASS_THROUGH_CUSTOMERS.includes(c.key) ? "대납료 포함" : undefined} />,
            krw(c.revenue),
            krw(c.cost),
            krw(c.margin),
            pct(c.marginRate),
            pct(c.costRatio),
          ])}
          foot={["합계", krw(ytd.revenue), krw(ytd.cogs), krw(ytd.grossProfit), pct(ytd.grossMargin), pct(ytd.cogsRatio)]}
        />
      </Card>

      {/* 월별 상세 */}
      <Card title="월별 상세" subtitle="전체 기준">
        <Table
          head={["월", "매출", "비용", "이익", "수익률", "원가율", "매출 증감"]}
          rows={d.total.map((p) => [
            monthLabel(p.period),
            krw(p.revenue),
            krw(p.cogs),
            krw(p.grossProfit),
            pct(p.grossMargin),
            pct(p.cogsRatio),
            signedPct(p.revenueMoM),
          ])}
        />
        <p className="mt-3 text-xs text-ink-2">
          9월 매출 증감(+{((d.total[1]?.revenueMoM ?? 0) * 100).toFixed(0)}%)은 HKC 거래가 9월에 시작된 영향입니다.
        </p>
      </Card>

      <footer className="px-1 pb-4 text-xs leading-relaxed text-ink-2">
        출처: {d.source.replace(/^data\//, "")} · 금액은 부가세 포함 · HKC 비용에는 영세율 항목과 대납료가 포함되어 있어
        HKC·전체 비율은 참고 지표입니다.
      </footer>
    </main>
  );
}

const diff = (a: number | null, b: number | null) => (a == null || b == null ? null : a - b);

function Card({ title, subtitle, children }: { title?: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      {title && (
        <header className="mb-3">
          <h2 className="text-base font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-ink-2">{subtitle}</p>}
        </header>
      )}
      {children}
    </section>
  );
}

function Stat({ label, value, delta }: { label: string; value: string; delta?: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-xl font-semibold">{value}</dd>
      {delta && <dd className="mt-0.5 text-xs">{delta}</dd>}
    </div>
  );
}

/** 증감: 방향 아이콘 + 값, 색은 (방향 × 좋은 방향 여부) */
function Delta({ value, text, higherIsBetter }: { value: number | null; text: string; higherIsBetter: boolean }) {
  if (value == null) return <span className="text-ink-2">–</span>;
  const up = value > 0;
  const good = up === higherIsBetter;
  return (
    <span className="font-medium tabular-nums" style={{ color: value === 0 ? "var(--text-secondary)" : good ? "var(--delta-good)" : "var(--delta-bad)" }}>
      <span aria-hidden>{up ? "▲" : "▼"}</span> {text}
    </span>
  );
}

function Name({ name, color, note }: { name: string; color: string; note?: string }) {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className="size-2.5 rounded-sm" style={{ background: color }} />
      <span className="font-medium">{name}</span>
      {note && <span className="text-[10px] text-ink-2">{note}</span>}
    </span>
  );
}

function Table({ head, rows, foot, className = "" }: { head: string[]; rows: ReactNode[][]; foot?: ReactNode[]; className?: string }) {
  return (
    <div className={`-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5 ${className}`}>
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-ink-2">
            {head.map((h, i) => (
              <th key={h} scope="col" className={`py-2 font-medium ${i === 0 ? "text-left" : "text-right"}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className="border-b border-line last:border-0">
              {r.map((c, i) => (
                <td key={i} className={`py-2 tabular-nums ${i === 0 ? "text-left" : "text-right"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {foot && (
          <tfoot>
            <tr className="border-t border-line font-semibold">
              {foot.map((c, i) => (
                <td key={i} className={`py-2 tabular-nums ${i === 0 ? "text-left" : "text-right"}`}>
                  {c}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
