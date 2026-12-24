import { lazy, useMemo } from 'react';
import { ArrowRight, Landmark, PauseCircle, TrendingDown, TrendingUp } from 'lucide-react';
import { LazyChartViewport } from './LazyChartViewport';
import type { GradientStop, OverlayChartPoint } from './FedRateCycleChart';
import type {
  FedCyclePhase,
  FedRateApiResponse,
  FomcDecisionStep,
  SpyWeeklyPoint,
} from '../../api/fed';

const FedRateCycleChart = lazy(() => import('./FedRateCycleChart'));

export type { FedRateApiResponse };

function formatBps(bps: number): string {
  return `${bps > 0 ? '+' : ''}${bps}bp`;
}

function formatYearMonth(isoDate: string): string {
  return isoDate.slice(0, 7).replace('-', '.');
}

function formatRangeShort(range: [number, number]): string {
  return `${range[0].toFixed(2)}–${range[1].toFixed(2)}%`;
}

function directionColor(dir: 'baseline' | 'hike' | 'cut'): string {
  if (dir === 'hike') return '#f43f5e';
  if (dir === 'cut') return '#10b981';
  return '#94a3b8';
}

function buildOverlayChartData(
  steps: FomcDecisionStep[],
  spySeries: SpyWeeklyPoint[],
): {
  points: OverlayChartPoint[];
  stops: GradientStop[];
  rateDomainMax: number;
  spyDomain: [number, number];
  yearTickDates: string[];
} {
  if (steps.length === 0) {
    return {
      points: [],
      stops: [],
      rateDomainMax: 6,
      spyDomain: [350, 700],
      yearTickDates: [],
    };
  }

  let points: OverlayChartPoint[] = [];

  if (spySeries.length >= 2) {
    const firstSpy = spySeries[0].close;
    let stepIdx = 0;
    const assignedDecisions = new Set<number>();

    points = spySeries.map((sp, idx) => {
      while (stepIdx + 1 < steps.length && steps[stepIdx + 1].date <= sp.date) {
        stepIdx += 1;
      }
      const active = steps[stepIdx];
      let decisionNote: string | null = null;
      if (stepIdx > 0 && !assignedDecisions.has(stepIdx)) {
        // Attach FOMC decision note to the first weekly bar on/after decision date
        assignedDecisions.add(stepIdx);
        decisionNote = `${active.direction === 'hike' ? 'FOMC 加息' : 'FOMC 降息'} ${formatBps(active.changeBps)}`;
      }
      const spyReturnPct =
        firstSpy > 0 ? Number((((sp.close - firstSpy) / firstSpy) * 100).toFixed(1)) : null;

      return {
        date: sp.date,
        label: idx === spySeries.length - 1 ? sp.date : sp.date.slice(0, 7),
        rateUpper: active.upper,
        rateLower: active.lower,
        rateRange: `${active.lower.toFixed(2)}%–${active.upper.toFixed(2)}%`,
        direction: active.direction,
        spy: sp.close,
        spyReturnPct,
        decisionNote,
      };
    });
  } else {
    points = steps.map((s) => ({
      date: s.date,
      label: s.date.slice(0, 7),
      rateUpper: s.upper,
      rateLower: s.lower,
      rateRange: `${s.lower.toFixed(2)}%–${s.upper.toFixed(2)}%`,
      direction: s.direction,
      spy: null,
      spyReturnPct: null,
      decisionNote:
        s.direction === 'baseline'
          ? '零利率基线'
          : `${s.direction === 'hike' ? 'FOMC 加息' : 'FOMC 降息'} ${formatBps(s.changeBps)}`,
    }));
  }

  // Build crisp horizontal SVG gradient stops matching hiking/cutting regime segments
  const stops: GradientStop[] = [];
  const total = Math.max(1, points.length - 1);
  if (points.length > 0) {
    let prevDir = points[0].direction;
    stops.push({ offset: '0%', color: directionColor(prevDir) });
    for (let i = 1; i < points.length; i++) {
      const dir = points[i].direction;
      if (dir !== prevDir) {
        const pct = `${((i / total) * 100).toFixed(2)}%`;
        stops.push({ offset: pct, color: directionColor(prevDir) });
        stops.push({ offset: pct, color: directionColor(dir) });
        prevDir = dir;
      }
    }
    stops.push({ offset: '100%', color: directionColor(prevDir) });
  }

  const maxRate = points.reduce((m, p) => Math.max(m, p.rateUpper), 5.5);
  const rateDomainMax = Math.ceil(maxRate + 1); // Keeps rate area in lower-mid zone so SPY glides cleanly above

  const spyVals = points.map((p) => p.spy).filter((v): v is number => v !== null);
  let spyDomain: [number, number] = [350, 720];
  if (spyVals.length >= 2) {
    const minSpy = Math.min(...spyVals);
    const maxSpy = Math.max(...spyVals);
    const span = Math.max(40, maxSpy - minSpy);
    // Add extra bottom padding so SPY curve sits predominantly above the Fed rate step area
    const domainMin = Math.floor((minSpy - span * 0.28) / 20) * 20;
    const domainMax = Math.ceil((maxSpy + span * 0.08) / 20) * 20;
    spyDomain = [Math.max(0, domainMin), domainMax];
  }

  // Pick first point of each year as clean X-axis tick
  const seenYears = new Set<string>();
  const yearTickDates: string[] = [];
  for (const p of points) {
    const yr = p.date.slice(0, 4);
    if (!seenYears.has(yr)) {
      seenYears.add(yr);
      yearTickDates.push(p.date);
    }
  }

  return { points, stops, rateDomainMax, spyDomain, yearTickDates };
}

export function FedRateCycleSection({
  data,
  loading,
}: {
  data: FedRateApiResponse | null;
  loading: boolean;
}) {
  const isHiking = (data?.cycleDirection ?? 'hiking') === 'hiking';

  const iconBoxClass = !data
    ? 'bg-sky-500/12 text-sky-500 border-sky-500/25'
    : isHiking
      ? 'bg-rose-500/12 text-rose-500 border-rose-500/25'
      : 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25';

  const cycleBadgeClass = !data
    ? 'bg-sky-500/12 text-sky-500 border-sky-500/25'
    : isHiking
      ? 'bg-rose-500/14 text-rose-500 border-rose-500/30'
      : 'bg-emerald-500/14 text-emerald-500 border-emerald-500/30';

  const statusBadgeClass = !data
    ? 'bg-amber-500/12 text-amber-500 border-amber-500/25'
    : data.live
      ? 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25'
      : 'bg-amber-500/12 text-amber-500 border-amber-500/25';

  const expectationToneClass =
    data?.marketExpectationTone === 'rose'
      ? 'text-rose-500'
      : data?.marketExpectationTone === 'emerald'
        ? 'text-emerald-500'
        : 'text-amber-500';

  const steps: FomcDecisionStep[] = data?.steps ?? [];
  const spySeries: SpyWeeklyPoint[] = data?.spySeries ?? [];
  const phases: FedCyclePhase[] = data?.phases ?? [];

  const { points, stops, rateDomainMax, spyDomain, yearTickDates } = useMemo(
    () => buildOverlayChartData(steps, spySeries),
    [steps, spySeries],
  );

  const hasSpy = spySeries.length >= 2;

  const watchlistImpactText = !data
    ? '正在同步美联储 FOMC 目标利率区间与历史决议序列…'
    : isHiking
      ? '周期传导：当前处于加息周期，短端美元无风险利率抬升直接增厚 CRCL（USDC）储备利息收入；同时分母端贴现率上行对 GOOG 高估值扩张及港股（0700.HK）外资流动性形成约束。'
      : '周期传导：当前处于降息周期，美元流动性趋于宽松、贴现率下行利好 GOOG 与港股腾讯（0700.HK）估值修复；但短端基准利率下移将逐步收窄 CRCL 储备资产利息收益率。';

  return (
    <section className="space-y-3">
      {/* Independent Section Header */}
      <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
        <h2 className="text-xs font-semibold text-[var(--text-muted)]">
          美联储利率 · 货币政策周期
        </h2>
        <span className="text-[11px] text-[var(--text-faint)]">
          FOMC 目标区间 · NY Fed 官方源
        </span>
      </div>

      {/* Main Independent Card */}
      <div className="unified-card rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Top Row: Identity + Hero Target Rate + Cycle Verdict Badge */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          {/* Left: Icon + Title + Hero Rate + Verdict Pill */}
          <div className="space-y-3">
            <div className="flex items-center justify-between lg:justify-start gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconBoxClass}`}
                >
                  <Landmark className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--text-primary)] leading-tight">
                    联邦基金目标利率
                  </div>
                  <div className="text-[10px] font-semibold tracking-wider text-[var(--text-faint)] mt-0.5">
                    FED FUNDS TARGET RANGE · FOMC
                  </div>
                </div>
              </div>

              <span
                className={`lg:ml-2 inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0 ${statusBadgeClass}`}
              >
                {loading && !data ? '同步中' : data?.live ? '实时' : '快照'}
              </span>
            </div>

            {/* Hero Number + Cycle Verdict Badge */}
            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
              <span className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)] leading-none">
                {data ? data.targetRangeText : '—'}
              </span>

              {data ? (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 ${cycleBadgeClass}`}
                >
                  {data.isPaused ? (
                    <PauseCircle className="w-3.5 h-3.5" />
                  ) : isHiking ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  <span>{data.cycleLabel}</span>
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border bg-[var(--surface-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]">
                  周期判定中…
                </span>
              )}
            </div>
          </div>

          {/* Right: Live Money-Market Benchmark Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="text-[10px] text-[var(--text-faint)]">有效利率 EFFR</div>
              <div className="mt-0.5 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {data ? `${data.effr.toFixed(2)}%` : '—'}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="text-[10px] text-[var(--text-faint)]">目标中枢</div>
              <div className="mt-0.5 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {data ? `${data.targetMid.toFixed(2)}%` : '—'}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="text-[10px] text-[var(--text-faint)]">隔夜 SOFR</div>
              <div className="mt-0.5 text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {data?.sofr !== null && data?.sofr !== undefined ? `${data.sofr.toFixed(2)}%` : '—'}
              </div>
            </div>

            <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2">
              <div className="text-[10px] text-[var(--text-faint)]">最近决议调整</div>
              <div
                className={`mt-0.5 text-sm font-bold tabular-nums ${
                  !data
                    ? 'text-[var(--text-muted)]'
                    : data.lastDecision.changeBps >= 0
                      ? 'text-rose-500'
                      : 'text-emerald-500'
                }`}
              >
                {data ? formatBps(data.lastDecision.changeBps) : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Middle Row: 4-Tile Cycle & Forward Pricing Breakdown */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Tile 1: Current Cycle */}
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 space-y-1">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">当前所处周期</div>
            <div
              className={`text-sm sm:text-base font-bold tabular-nums ${
                !data
                  ? 'text-[var(--text-muted)]'
                  : isHiking
                    ? 'text-rose-500'
                    : 'text-emerald-500'
              }`}
            >
              {data
                ? `${data.cycleShortLabel}（${formatBps(data.currentCycle.totalBps)}）`
                : '—'}
            </div>
            <div className="text-[10px] tabular-nums text-[var(--text-faint)] truncate">
              {data
                ? `本轮已${isHiking ? '加息' : '降息'} ${data.currentCycle.moveCount} 次 · 自 ${formatYearMonth(data.currentCycle.startDate)}`
                : '等待同步'}
            </div>
          </div>

          {/* Tile 2: Latest FOMC Move */}
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 space-y-1">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">最近一次动作</div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-[var(--text-primary)]">
              {data
                ? `${data.lastDecision.direction === 'hike' ? '加息' : '降息'} ${Math.abs(data.lastDecision.changeBps)}bp`
                : '—'}
            </div>
            <div className="text-[10px] tabular-nums text-[var(--text-faint)] truncate">
              {data
                ? `${data.lastDecision.date}（前值 ${data.lastDecision.prevRangeText}）`
                : '等待同步'}
            </div>
          </div>

          {/* Tile 3: Position vs Peak & Trough */}
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 space-y-1">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">周期高低水位</div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-[var(--text-primary)]">
              {data
                ? data.vsPeakBps === 0
                  ? '处于周期峰值'
                  : `距峰值 ${formatBps(data.vsPeakBps)}`
                : '—'}
            </div>
            <div className="text-[10px] tabular-nums text-[var(--text-faint)] truncate">
              {data
                ? `峰值 ${data.peakRangeText} · 前低 ${data.recentTroughRangeText}`
                : '等待同步'}
            </div>
          </div>

          {/* Tile 4: Market Implied Forward Expectation */}
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 space-y-1">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">市场远期计价</div>
            <div className="text-sm sm:text-base font-bold tabular-nums text-[var(--text-primary)]">
              {data?.impliedFedFunds30d !== null && data?.impliedFedFunds30d !== undefined
                ? `期货隐含 ${data.impliedFedFunds30d.toFixed(2)}%`
                : data?.us2yYield !== null && data?.us2yYield !== undefined
                  ? `2Y 美债 ${data.us2yYield.toFixed(2)}%`
                  : '—'}
            </div>
            <div className={`text-[10px] font-medium tabular-nums truncate ${expectationToneClass}`}>
              {data
                ? data.us2yYield !== null
                  ? `${data.marketExpectationLabel}（2Y ${data.us2yYield.toFixed(2)}%）`
                  : data.marketExpectationLabel
                : '等待同步'}
            </div>
          </div>
        </div>

        {/* Dual-Axis Overlay Chart: SPY Line Overlaid Above Fed Target Rate Step Area */}
        {points.length >= 2 && (
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-3 space-y-2.5">
            {/* Chart Header & Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
              <div className="font-medium text-[var(--text-secondary)]">
                2022 至今 美联储目标利率 × SPY 走势叠加
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[10px] text-[var(--text-muted)]">
                {hasSpy && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 rounded-full bg-sky-400 inline-block" />
                    <span className="font-semibold text-[var(--text-primary)]">
                      SPY {data?.spyLatest !== null && data?.spyLatest !== undefined ? `$${data.spyLatest.toFixed(2)}` : ''}
                    </span>
                    {data?.spySince2022Pct !== null && data?.spySince2022Pct !== undefined && (
                      <span
                        className={`font-semibold ${
                          data.spySince2022Pct >= 0 ? 'text-rose-500' : 'text-emerald-500'
                        }`}
                      >
                        {data.spySince2022Pct >= 0 ? '+' : ''}
                        {data.spySince2022Pct.toFixed(1)}%
                      </span>
                    )}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-rose-500/80 inline-block" />
                  <span>加息</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-emerald-500/80 inline-block" />
                  <span>降息</span>
                </span>
              </div>
            </div>

            {/* Composed Dual-Axis Chart (Lazy-loaded on viewport approach) */}
            <LazyChartViewport
              className="h-[190px] sm:h-[220px]"
              ariaLabel="2022 至今美联储目标利率与 SPY 走势叠加图"
            >
              <FedRateCycleChart
                points={points}
                stops={stops}
                rateDomainMax={rateDomainMax}
                spyDomain={spyDomain}
                yearTickDates={yearTickDates}
                hasSpy={hasSpy}
              />
            </LazyChartViewport>

            {/* Cycle Phase Evolution Strip */}
            {phases.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {phases.map((phase, idx) => {
                  const isCurrent = idx === phases.length - 1;
                  const phaseHiking = phase.direction === 'hiking';
                  const chipClass = phaseHiking
                    ? isCurrent
                      ? 'bg-rose-500/14 text-rose-500 border-rose-500/35 font-semibold'
                      : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                    : isCurrent
                      ? 'bg-emerald-500/14 text-emerald-500 border-emerald-500/35 font-semibold'
                      : 'bg-[var(--surface-card)] text-[var(--text-muted)] border-[var(--border-subtle)]';

                  const spanText = isCurrent
                    ? `${formatYearMonth(phase.startDate)}–至今`
                    : `${formatYearMonth(phase.startDate)}–${formatYearMonth(phase.lastMoveDate)}`;

                  return (
                    <div key={phase.startDate} className="inline-flex items-center gap-1.5">
                      {idx > 0 && (
                        <ArrowRight className="w-3 h-3 text-[var(--text-faint)] shrink-0" />
                      )}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] border tabular-nums ${chipClass}`}
                      >
                        <span>{spanText}</span>
                        <span>{phase.label}</span>
                        <span>
                          {formatBps(phase.totalBps)}（{phase.moveCount}次 ·{' '}
                          {formatRangeShort(phase.toRange)}）
                        </span>
                        {isCurrent && <span>· 当前</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Bottom Transmission Note + Official Data Date */}
        <div className="border-t border-[var(--border-subtle)] pt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            {watchlistImpactText}
          </p>
          <span className="text-[11px] tabular-nums text-[var(--text-faint)] shrink-0">
            {data ? `NY Fed 数据日 ${data.effectiveDate}` : '等待同步'}
          </span>
        </div>
      </div>
    </section>
  );
}
