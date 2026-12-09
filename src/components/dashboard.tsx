"use client";

import { useMemo, useState, type ReactNode } from "react";
import { DonutChart, Gauge, Legend, LineChart, MarginBars, SegmentedBar, StackedColumnChart } from "@/components/charts";
import {
  CUSTOMERS,
  getFinanceDashboard,
  HAS_SGA,
  PERIODS,
  NOTES,
  noteFor,
  SEGMENTS,
  segmentLabel,
  SOURCE,
  START_DATES,
} from "@/lib/finance";
import { krw, krwCompact, monthLabel, pct, signedPct, signedPp } from "@/lib/format";

const days = (n: number | null | undefined) => (n ? `${n}일` : "–");
const krwOrDash = (v: number | null | undefined) => (v == null ? "–" : krw(v));
const change = (a: number | null | undefined, b: number | null | undefined) => (a == null || !b ? null : a / b - 1);
const startLabel = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const SGA_NOTE = HAS_SGA ? "판관비 차감" : "판관비 미입력 · 수익률과 동일";

const COLOR: Record<string, string> = {
  BTL: "var(--series-1)",
  HKC: "var(--series-2)",
  전체: "var(--series-3)",
};

/** 서비스 색: 업체 색(파랑·주황)과 겹치지 않는 팔레트 칸 */
const SEG_COLOR = (s: string) => `var(--seg-${s}, var(--text-secondary))`;

const diff = (a: number | null | undefined, b: number | null | undefined) => (a == null || b == null ? null : a - b);

export function Dashboard() {
  const [period, setPeriod] = useState(PERIODS.at(-1)!);
  const d = useMemo(() => getFinanceDashboard(period), [period]);
  const select = (i: number) => setPeriod(PERIODS[i]);

  const labels = PERIODS.map(monthLabel);
  const first = monthLabel(d.firstPeriod);
  const sel = monthLabel(d.period);
  const range = d.index === 0 ? sel : `${first}–${sel}`;
  const year = d.period.slice(0, 4);
  const { month, previous, cumulative } = d;
  const prevLabel = previous ? monthLabel(previous.period) : null;

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6 sm:py-10 [&>*]:min-w-0">
      {/* 브랜드 헤더: 톤 다운한 남색 + 금빛 포인트 */}
      <header
        className="relative overflow-hidden rounded-2xl px-5 py-5 shadow-sm"
        style={{ background: "var(--header-bg)", color: "var(--header-ink)" }}
      >
        <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: "var(--brand-gold)" }} />
        <span
          aria-hidden
          className="pointer-events-none absolute -right-10 -bottom-16 size-48 rounded-full opacity-20 blur-2xl"
          style={{ background: "var(--brand-gold)" }}
        />
        <p className="text-sm font-bold tracking-[0.3em]" style={{ color: "var(--brand-gold)" }}>
          새온로지스
        </p>
        <h1 className="mt-1 text-xl font-bold tracking-tight">{year}년 월말 마감 실적</h1>
        <p className="mt-1 text-xs" style={{ color: "var(--header-ink-2)" }}>
          금액은 부가세 포함 기준 · 12월 미입력
        </p>
      </header>

      {/* 기준월 선택: 모든 카드가 이 값을 따른다 */}
      <nav
        aria-label="기준월 선택"
        className="sticky top-0 z-20 -mx-4 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-2xl sm:px-3"
        style={{ background: "var(--nav-bg)" }}
      >
        <div className="flex items-center gap-3">
          <span className="shrink-0 text-xs font-medium text-ink-2">기준월</span>
          <div role="radiogroup" className="flex flex-1 gap-1 rounded-xl border border-line bg-surface p-1">
            {PERIODS.map((p, i) => {
              const active = p === d.period;
              return (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => select(i)}
                  className={`h-9 flex-1 rounded-lg text-sm font-medium transition-colors ${
                    active ? "font-semibold shadow-sm" : "text-ink-2 hover:bg-page"
                  }`}
                  style={active ? { background: "var(--active-bg)", color: "var(--active-ink)" } : undefined}
                >
                  {labels[i]}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* 1. 기준월 실적 (가장 먼저) */}
      <Card title={`${sel} 실적`} subtitle={prevLabel ? `${prevLabel} 대비` : "첫 달 (비교 대상 없음)"}>
        <p className="text-sm text-ink-2">{sel} 이익</p>
        <p className="mt-1 text-5xl font-semibold tracking-tight">{krwCompact(month.grossProfit)}원</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-ink-2">
          <span className="tabular-nums">{krw(month.grossProfit)}</span>
          {previous && (
            <Delta
              value={month.grossProfit - previous.grossProfit}
              text={`${signedPct(previous.grossProfit ? month.grossProfit / previous.grossProfit - 1 : null)} (${prevLabel} 대비)`}
              higherIsBetter
            />
          )}
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
          <Stat
            label="매출"
            value={`${krwCompact(month.revenue)}원`}
            delta={previous && <Delta value={month.revenueMoM} text={signedPct(month.revenueMoM)} higherIsBetter />}
          />
          <Stat
            label="비용"
            value={`${krwCompact(month.totalCost)}원`}
            delta={
              previous && (
                <Delta
                  value={diff(month.totalCost, previous.totalCost)}
                  text={signedPct(change(month.totalCost, previous.totalCost))}
                  higherIsBetter={false}
                />
              )
            }
          />
          <Stat
            label="원가율"
            value={pct(month.cogsRatio)}
            delta={
              previous && (
                <Delta
                  value={diff(month.cogsRatio, previous.cogsRatio)}
                  text={signedPp(diff(month.cogsRatio, previous.cogsRatio))}
                  higherIsBetter={false}
                />
              )
            }
          />
          <Stat
            label="영업마진율"
            value={pct(month.operatingMargin)}
            hint={SGA_NOTE}
            delta={
              previous && (
                <Delta
                  value={diff(month.operatingMargin, previous.operatingMargin)}
                  text={signedPp(diff(month.operatingMargin, previous.operatingMargin))}
                  higherIsBetter
                />
              )
            }
          />
          <Stat
            label="일평균 이익"
            value={krwOrDash(month.dailyProfit)}
            delta={
              previous && (
                <Delta
                  value={diff(month.dailyProfit, previous.dailyProfit)}
                  text={signedPct(change(month.dailyProfit, previous.dailyProfit))}
                  higherIsBetter
                />
              )
            }
          />
          <Stat label="일평균 매출" value={krwOrDash(month.dailyRevenue)} />
          <Stat label="운영일수" value={days(month.days)} />
        </dl>
      </Card>

      {/* 2. 누계 실적 (기준월 실적 바로 아래) */}
      <Card title={`누계 실적 (${range})`} subtitle={`${startLabel(START_DATES.BTL)} 거래 시작 이후 ${sel}까지`}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
          <Stat label="누계 이익" value={`${krwCompact(cumulative.grossProfit)}원`} hint={krw(cumulative.grossProfit)} />
          <Stat label="누계 매출" value={`${krwCompact(cumulative.revenue)}원`} />
          <Stat label="누계 비용" value={`${krwCompact(cumulative.totalCost)}원`} />
          <Stat label="누계 수익률" value={pct(cumulative.grossMargin)} />
          <Stat label="누계 원가율" value={pct(cumulative.cogsRatio)} />
          <Stat label="비용대비 수익률" value={pct(cumulative.returnOnCost)} hint="이익 ÷ 비용" />
          <Stat label="영업마진율" value={pct(cumulative.operatingMargin)} hint={SGA_NOTE} />
          <Stat label="일평균 이익" value={krwOrDash(cumulative.dailyProfit)} hint={`운영 ${days(cumulative.days)}`} />
        </dl>
      </Card>

      {/* 3. 기준월 수익성 계기판 */}
      <Card title={`${sel} 수익성 계기판`} subtitle={`세로 눈금은 ${range} 누계 값 · 바늘이 눈금보다 오른쪽이면 평균 이상`}>
        <div className="grid grid-cols-2 gap-2">
          <Gauge
            label="수익률"
            value={month.grossMargin}
            reference={cumulative.grossMargin}
            referenceLabel="누계"
            caption="이익 ÷ 매출"
          />
          <Gauge
            label="비용대비 수익률"
            value={month.returnOnCost}
            reference={cumulative.returnOnCost}
            referenceLabel="누계"
            caption="이익 ÷ 비용"
          />
        </div>
      </Card>

      {/* 4. 기준월 매출 구성 도넛 */}
      <Card title={`${sel} 매출 구성`} subtitle="조각이나 항목에 손가락을 대면 비중이 보입니다">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-center text-xs font-medium text-ink-2">업체별 매출</p>
            <DonutChart
              ariaLabel={`${sel} 업체별 매출 비중 도넛 차트`}
              centerLabel="매출 합계"
              centerValue={`${krwCompact(month.revenue)}원`}
              unit="krw"
              parts={d.monthCustomers.map(({ customer, point }) => ({
                key: customer,
                label: customer,
                color: COLOR[customer],
                value: point?.revenue ?? 0,
              }))}
            />
          </div>
          <div>
            <p className="mb-2 text-center text-xs font-medium text-ink-2">매출 = 비용 + 이익</p>
            <DonutChart
              ariaLabel={`${sel} 매출 대비 비용과 이익 도넛 차트`}
              centerLabel="수익률"
              centerValue={pct(month.grossMargin)}
              unit="krw"
              parts={[
                { key: "profit", label: "이익", color: "var(--series-3)", value: Math.max(month.grossProfit, 0) },
                { key: "cost", label: "비용", color: "var(--part-neutral)", value: month.totalCost },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* 5. 기준월 업체별 상세 */}
      <Card title={`${sel} 업체별 상세`} subtitle={prevLabel ? `매출 증감은 ${prevLabel} 대비` : undefined}>
        <Table
          minWidth={860}
          head={["업체", "매출", "비용", "이익", "수익률", "원가율", "비용대비 수익률", "운영일수", "일평균 이익", "매출 증감"]}
          rows={d.monthCustomers.map(({ customer, point }) => [
            <Name key="n" color={COLOR[customer]} name={customer} />,
            point ? krw(point.revenue) : "거래 없음",
            point ? krw(point.cogs) : "–",
            point ? krw(point.grossProfit) : "–",
            pct(point?.grossMargin),
            pct(point?.cogsRatio),
            pct(point?.returnOnCost),
            days(point?.days),
            krwOrDash(point?.dailyProfit),
            signedPct(point?.revenueMoM),
          ])}
          foot={[
            "합계",
            krw(month.revenue),
            krw(month.cogs),
            krw(month.grossProfit),
            pct(month.grossMargin),
            pct(month.cogsRatio),
            pct(month.returnOnCost),
            days(month.days),
            krwOrDash(month.dailyProfit),
            signedPct(month.revenueMoM),
          ]}
        />
        <p className="mt-2 text-xs text-ink-2">
          운영일수는 거래 시작일(
          {CUSTOMERS.map((c) => `${c} ${startLabel(START_DATES[c])}`).join(", ")})부터 달력 기준입니다. 합계는 회사 운영일수
          기준입니다.
        </p>
        <Notes notes={NOTES.filter((n) => n.period === d.period)} />
      </Card>

      {/* 6. 기준월 서비스별 실적 */}
      <Card title={`${sel} 서비스별 실적`} subtitle="창고 · 운송 · 통관·컨설팅 (업체 합산)">
        <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-[200px_minmax(0,1fr)]">
          <DonutChart
            ariaLabel={`${sel} 서비스별 매출 비중 도넛 차트`}
            centerLabel="매출 합계"
            centerValue={`${krwCompact(month.revenue)}원`}
            unit="krw"
            parts={SEGMENTS.map((s) => ({
              key: s,
              label: segmentLabel(s),
              color: SEG_COLOR(s),
              value: d.monthSegments.find((g) => g.key === s)?.revenue ?? 0,
            }))}
          />
          <Table
            minWidth={520}
            head={["서비스", "매출", "비용", "이익", "수익률", "비용대비 수익률"]}
            rows={SEGMENTS.map((s) => {
              const g = d.monthSegments.find((x) => x.key === s);
              return [
                <Name key="n" color={SEG_COLOR(s)} name={segmentLabel(s)} />,
                g ? krw(g.revenue) : "거래 없음",
                g ? krw(g.cost) : "–",
                g ? <Signed key="m" value={g.margin} /> : "–",
                pct(g?.marginRate),
                pct(g?.returnOnCost),
              ];
            })}
          />
        </div>
        <Notes notes={NOTES.filter((n) => n.period === d.period && n.segment)} />
      </Card>

      {/* 7. 업체 × 서비스 수익률 (누계, 기준월 값 병기) */}
      <Card title="업체 × 서비스 수익률" subtitle={`${range} 누계 · 수익률 높은 순 · 오른쪽 아래는 ${sel} 값`}>
        <MarginBars
          ariaLabel="업체와 서비스 조합별 누계 수익률"
          rows={d.pairs.map((p) => ({
            key: p.key,
            label: `${p.customer} · ${segmentLabel(p.segment)}`,
            color: SEG_COLOR(p.segment),
            value: p.marginRate,
            amount: `이익 ${krw(p.margin)} / 매출 ${krwCompact(p.revenue)}원`,
            note: p.month ? `${sel} ${pct(p.month.marginRate)}` : `${sel} 거래 없음`,
            annotation: p.month ? noteFor(d.period, p.customer, p.segment) : null,
          }))}
        />
        <div className="mt-4">
          <Legend items={SEGMENTS.map((s) => ({ label: segmentLabel(s), color: SEG_COLOR(s) }))} />
        </div>
      </Card>

      {/* 8. 인사이트 (누계 범위 기준) */}
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 text-sm">
        {d.monthLossPairs.map((p) => (
          <div key={`m-${p.key}`} className="flex gap-2.5">
            <span aria-hidden className="mt-0.5 text-base leading-none" style={{ color: "var(--critical)" }}>
              ▼
            </span>
            <p>
              <span className="font-semibold">
                {sel} 단월 적자: {p.customer} {segmentLabel(p.segment)} {krw(p.margin)} (수익률 {pct(p.marginRate)})
              </span>
              <span className="text-ink-2">
                {" "}
                · 매출 {krw(p.revenue)} &lt; 비용 {krw(p.cost)}.
              </span>
              {p.note && <span className="font-medium"> {p.note}.</span>}
            </p>
          </div>
        ))}
        {d.lossMakers.map((p) => (
          <div key={p.key} className="flex gap-2.5">
            <span aria-hidden className="mt-0.5 text-base leading-none" style={{ color: "var(--critical)" }}>
              ▼
            </span>
            <p>
              <span className="font-semibold">
                적자: {p.customer} {segmentLabel(p.segment)} 누계 {krw(p.margin)} (수익률 {pct(p.marginRate)})
              </span>
              <span className="text-ink-2">
                {" "}
                · 매출 {krw(p.revenue)} &lt; 비용 {krw(p.cost)}.{" "}
                {p.month ? `${sel}은 ${pct(p.month.marginRate)}로 ${p.month.margin >= 0 ? "흑자 전환" : "적자 지속"}.` : ""}
              </span>
            </p>
          </div>
        ))}
        {d.segments.length > 1 && (
          <div className="flex gap-2.5">
            <span aria-hidden className="mt-0.5 text-base leading-none" style={{ color: "var(--warning)" }}>
              ▲
            </span>
            <p>
              <span className="font-semibold">
                서비스 수익률: {d.segments
                  .slice()
                  .sort((a, b) => (b.marginRate ?? 0) - (a.marginRate ?? 0))
                  .map((g) => `${segmentLabel(g.key)} ${pct(g.marginRate)}`)
                  .join(" > ")}
              </span>
              <span className="text-ink-2">
                {" "}
                ({range} 누계).{" "}
                {(() => {
                  const low = d.segments.reduce((a, b) => ((b.marginRate ?? 0) < (a.marginRate ?? 0) ? b : a));
                  return `${segmentLabel(low.key)}은 매출 비중 ${pct(low.revenueShare)}에 비해 이익 기여가 가장 작습니다.`;
                })()}
              </span>
            </p>
          </div>
        )}
        {d.index > 0 && (
          <div className="flex gap-2.5">
            <span aria-hidden className="mt-0.5 text-base leading-none" style={{ color: "var(--warning)" }}>
              ▲
            </span>
            <p>
              <span className="font-semibold">
                {range} 중 {monthLabel(d.worst.point.period)} 원가율이 {pct(d.worst.point.cogsRatio)}로 가장 높음
              </span>
              <span className="text-ink-2">
                {" "}
                ({CUSTOMERS.map((c) => `${c} ${pct(d.byCustomer[c][d.worst.index]?.cogsRatio)}`).join(", ")})
                .
              </span>
            </p>
          </div>
        )}
      </div>

      {/* 월별 매출 */}
      <Card title="월별 매출" subtitle="업체별 누적 · 막대를 누르면 기준월이 바뀝니다">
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
          selected={d.index}
          onSelect={select}
        />
      </Card>

      {/* 월별 서비스 매출 */}
      <Card title="월별 서비스 매출" subtitle="서비스별 누적 · 막대를 누르면 기준월이 바뀝니다">
        <Legend items={SEGMENTS.map((s) => ({ label: segmentLabel(s), color: SEG_COLOR(s) }))} />
        <StackedColumnChart
          ariaLabel="월별 서비스별 매출 누적 막대 차트"
          labels={labels}
          series={SEGMENTS.map((s) => ({
            key: s,
            label: segmentLabel(s),
            color: SEG_COLOR(s),
            values: d.bySegment[s].map((p) => p?.revenue ?? null),
          }))}
          unit="krw"
          selected={d.index}
          onSelect={select}
        />
      </Card>

      {/* 서비스별 월별 수익률 */}
      <Card title="서비스별 월별 수익률" subtitle="이익 ÷ 매출 · 점을 누르면 기준월이 바뀝니다">
        <Legend items={SEGMENTS.map((s) => ({ label: segmentLabel(s), color: SEG_COLOR(s), line: true }))} />
        <LineChart
          ariaLabel="서비스별 월별 수익률 선 차트"
          labels={labels}
          series={SEGMENTS.map((s) => ({
            key: s,
            label: segmentLabel(s),
            color: SEG_COLOR(s),
            values: d.bySegment[s].map((p) => p?.grossMargin ?? null),
          }))}
          unit="pct"
          selected={d.index}
          onSelect={select}
        />
        <ul className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
          {SEGMENTS.map((s) => {
            const cur = d.bySegment[s][d.index];
            const prev = d.index > 0 ? d.bySegment[s][d.index - 1] : null;
            const delta = diff(cur?.grossMargin, prev?.grossMargin);
            return (
              <li key={s} className="flex items-center justify-between gap-2 rounded-lg border border-line px-3 py-2">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="size-2.5 rounded-sm" style={{ background: SEG_COLOR(s) }} />
                  {segmentLabel(s)}
                </span>
                <span className="text-right">
                  <span className="font-semibold tabular-nums">{cur ? pct(cur.grossMargin) : "거래 없음"}</span>
                  {cur && prev && (
                    <span className="ml-1.5 text-xs">
                      <Delta value={delta} text={signedPp(delta)} higherIsBetter />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-xs text-ink-2">
          {sel} 기준{prevLabel ? ` · 증감은 ${prevLabel} 대비` : ""}
        </p>
        <Notes notes={NOTES.filter((n) => n.segment)} />
      </Card>

      {/* 월별 수익률 */}
      <Card title="월별 수익률" subtitle="이익 ÷ 매출">
        <Legend
          items={[
            ...CUSTOMERS.map((c) => ({ label: c, color: COLOR[c], line: true })),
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
          selected={d.index}
          onSelect={select}
        />
      </Card>

      {/* 월별 일평균 이익 */}
      <Card title="월별 일평균 이익" subtitle="이익 ÷ 운영일수 · 거래 시작 월도 같은 기준으로 비교">
        <Legend
          items={[
            ...CUSTOMERS.map((c) => ({ label: c, color: COLOR[c], line: true })),
            { label: "전체", color: COLOR["전체"], line: true },
          ]}
        />
        <LineChart
          ariaLabel="월별 업체별 일평균 이익 선 차트"
          labels={labels}
          series={[
            ...CUSTOMERS.map((c) => ({
              key: c,
              label: c,
              color: COLOR[c],
              values: d.byCustomer[c].map((p) => p?.dailyProfit ?? null),
            })),
            { key: "total", label: "전체", color: COLOR["전체"], values: d.total.map((p) => p.dailyProfit) },
          ]}
          unit="krw"
          selected={d.index}
          onSelect={select}
        />
      </Card>

      {/* 업체별 누계 */}
      <Card title="업체별 누계 현황" subtitle={`${range} 누계 기준`}>
        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-1.5 text-xs text-ink-2">누계 매출 비중</p>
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
            <p className="mb-1.5 text-xs text-ink-2">누계 이익 기여도</p>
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
          minWidth={820}
          head={["업체", "매출", "비용", "이익", "수익률", "원가율", "비용대비 수익률", "운영일수", "일평균 이익"]}
          rows={d.customers.map((c) => [
            <Name key="n" color={COLOR[c.key]} name={c.key} />,
            krw(c.revenue),
            krw(c.cost),
            krw(c.margin),
            pct(c.marginRate),
            pct(c.costRatio),
            pct(c.returnOnCost),
            days(c.days),
            krwOrDash(c.dailyProfit),
          ])}
          foot={[
            "합계",
            krw(cumulative.revenue),
            krw(cumulative.cogs),
            krw(cumulative.grossProfit),
            pct(cumulative.grossMargin),
            pct(cumulative.cogsRatio),
            pct(cumulative.returnOnCost),
            days(cumulative.days),
            krwOrDash(cumulative.dailyProfit),
          ]}
        />
      </Card>

      {/* 월별 추이 표: 행을 눌러 기준월 변경 */}
      <Card title="월별 추이" subtitle="전체 기준 · 행을 누르면 기준월이 바뀝니다">
        <Table
          minWidth={940}
          head={["월", "매출", "비용", "이익", "수익률", "원가율", "비용대비 수익률", "영업마진율", "운영일수", "일평균 이익", "매출 증감"]}
          selectedRow={d.index}
          onRowClick={select}
          rows={d.total.map((p) => [
            monthLabel(p.period),
            krw(p.revenue),
            krw(p.cogs),
            krw(p.grossProfit),
            pct(p.grossMargin),
            pct(p.cogsRatio),
            pct(p.returnOnCost),
            pct(p.operatingMargin),
            days(p.days),
            krwOrDash(p.dailyProfit),
            signedPct(p.revenueMoM),
          ])}
        />
        <p className="mt-3 text-xs text-ink-2">
          9월 매출 증감은 HKC 거래가 9월에 시작된 영향입니다. 월 간 비교는 일평균 이익이 더 정확합니다. 영업마진율: {SGA_NOTE}.
        </p>
      </Card>

      <footer className="px-1 pb-4 text-xs leading-relaxed text-ink-2">
        출처: {SOURCE.replace(/^data\//, "")} · 금액은 부가세 포함 기준 · 대납료(고객 대신 납부한 비용)는 마진과 무관하여
        매출·비용에서 제외되어 있습니다.
      </footer>
    </main>
  );
}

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

function Stat({ label, value, delta, hint }: { label: string; value: string; delta?: ReactNode; hint?: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="mt-0.5 text-xl font-semibold">{value}</dd>
      {delta && <dd className="mt-0.5 text-xs">{delta}</dd>}
      {hint && <dd className="mt-0.5 text-[11px] text-ink-2">{hint}</dd>}
    </div>
  );
}

/** 증감: 방향 아이콘 + 값, 색은 (방향 × 좋은 방향 여부) */
function Delta({ value, text, higherIsBetter }: { value: number | null; text: string; higherIsBetter: boolean }) {
  if (value == null) return <span className="text-ink-2">–</span>;
  const up = value > 0;
  const good = up === higherIsBetter;
  return (
    <span
      className="font-medium tabular-nums"
      style={{ color: value === 0 ? "var(--text-secondary)" : good ? "var(--delta-good)" : "var(--delta-bad)" }}
    >
      <span aria-hidden>{up ? "▲" : "▼"}</span> {text}
    </span>
  );
}

/** 데이터 설명 주석 (data/finance-config.json의 notes) */
function Notes({ notes }: { notes: { period: string; customer?: string; segment?: string; text: string }[] }) {
  if (notes.length === 0) return null;
  return (
    <ul className="mt-2 space-y-0.5 text-xs">
      {notes.map((n, i) => (
        <li key={i}>
          <span className="font-semibold">
            ※ {monthLabel(n.period)}
            {n.customer ? ` ${n.customer}` : ""}
            {n.segment ? ` ${segmentLabel(n.segment)}` : ""}:
          </span>{" "}
          {n.text}
        </li>
      ))}
    </ul>
  );
}

/** 음수 금액은 ▼ + 빨간 글씨로 (색만으로 구분하지 않음) */
function Signed({ value }: { value: number }) {
  if (value >= 0) return <>{krw(value)}</>;
  return (
    <span className="font-semibold" style={{ color: "var(--delta-bad)" }}>
      <span aria-hidden>▼ </span>
      {krw(value)}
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

function Table({
  head,
  rows,
  foot,
  className = "",
  selectedRow,
  onRowClick,
  minWidth = 560,
}: {
  head: string[];
  rows: ReactNode[][];
  foot?: ReactNode[];
  className?: string;
  selectedRow?: number;
  onRowClick?: (index: number) => void;
  /** 이 폭보다 좁으면 가로 스크롤 */
  minWidth?: number;
}) {
  const align = (i: number) => (i === 0 ? "text-left" : "text-right");
  return (
    <div className={`-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5 ${className}`}>
      <table className="w-full text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-line text-xs text-ink-2">
            {head.map((h, i) => (
              <th key={h} scope="col" className={`py-2 font-medium ${align(i)}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => {
            const active = ri === selectedRow;
            return (
              <tr
                key={ri}
                aria-selected={onRowClick ? active : undefined}
                onClick={onRowClick && (() => onRowClick(ri))}
                className={`border-b border-line last:border-0 ${onRowClick ? "cursor-pointer hover:bg-page" : ""} ${
                  active ? "bg-page font-semibold" : ""
                }`}
              >
                {r.map((c, i) => (
                  <td key={i} className={`py-2 tabular-nums ${align(i)} ${i === 0 ? "pl-1" : ""}`}>
                    {c}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        {foot && (
          <tfoot>
            <tr className="border-t border-line font-semibold">
              {foot.map((c, i) => (
                <td key={i} className={`py-2 tabular-nums ${align(i)} ${i === 0 ? "pl-1" : ""}`}>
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
