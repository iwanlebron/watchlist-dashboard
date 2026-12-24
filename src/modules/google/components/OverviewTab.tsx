import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Info,
  Target,
} from 'lucide-react';
import type {
  BalanceSheetAndConsensus,
  HistoryRange,
  MarketHistoryResponse,
} from '../types/dashboard';
import type { TechnicalSummary } from '../lib/technicals';
import { enrichCandlesWithValuationBands } from '../lib/technicals';
import type {
  CoreValuationMetrics,
  ReverseDcfResult,
  SotpResult,
  ValuationVerdict,
} from '../lib/valuation';

interface OverviewTabProps {
  core: CoreValuationMetrics;
  sotp: SotpResult;
  reverseDcf: ReverseDcfResult;
  verdict: ValuationVerdict;
  technicals: TechnicalSummary;
  consensus: BalanceSheetAndConsensus;
  activeRange: HistoryRange;
  onChangeRange: (r: HistoryRange) => void;
  activeHistory: MarketHistoryResponse | null;
  loadingHistory: boolean;
}

function TemperatureGauge({ score }: { score: number }) {
  // Semi-circle SVG gauge from 180deg (left, 0) to 0deg (right, 100)
  const clamped = Math.min(100, Math.max(0, score));
  const angleRad = Math.PI * (1 - clamped / 100);
  const cx = 110;
  const cy = 100;
  const r = 78;
  const nx = cx + r * Math.cos(angleRad);
  const ny = cy - r * Math.sin(angleRad);

  const label =
    clamped < 25
      ? '极度低估'
      : clamped < 42
        ? '偏低估'
        : clamped < 62
          ? '合理区间'
          : clamped < 78
            ? '偏高估'
            : '过热泡沫';

  const scoreColor =
    clamped < 25
      ? 'text-emerald-400'
      : clamped < 42
        ? 'text-teal-300'
        : clamped < 62
          ? 'text-sky-300'
          : clamped < 78
            ? 'text-amber-300'
            : 'text-rose-400';

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 220 120" className="w-56 h-32 overflow-visible">
        <defs>
          <linearGradient id="tempGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="30%" stopColor="#2dd4bf" />
            <stop offset="55%" stopColor="#38bdf8" />
            <stop offset="78%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#f43f5e" />
          </linearGradient>
        </defs>
        <path
          d="M 32 100 A 78 78 0 0 1 188 100"
          fill="none"
          stroke="rgba(148,163,184,0.16)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 32 100 A 78 78 0 0 1 188 100"
          fill="none"
          stroke="url(#tempGaugeGrad)"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <line
          x1={cx}
          y1={cy}
          x2={nx}
          y2={ny}
          stroke="#f8fafc"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="5" fill="#f8fafc" />
        <text x="20" y="116" fill="#64748b" fontSize="10" textAnchor="middle">
          0
        </text>
        <text x="110" y="14" fill="#64748b" fontSize="10" textAnchor="middle">
          50 合理
        </text>
        <text x="200" y="116" fill="#64748b" fontSize="10" textAnchor="middle">
          100
        </text>
      </svg>
      <div className="-mt-3 text-center">
        <div className={`font-mono-num text-3xl font-bold ${scoreColor}`}>{clamped}</div>
        <div className="text-xs font-medium text-slate-300 mt-0.5">
          估值温度 · {label}
        </div>
      </div>
    </div>
  );
}

export function OverviewTab({
  core,
  sotp,
  reverseDcf,
  verdict,
  technicals,
  consensus,
  activeRange,
  onChangeRange,
  activeHistory,
  loadingHistory,
}: OverviewTabProps) {
  const [showMA, setShowMA] = useState(true);
  const [showPeBands, setShowPeBands] = useState(true);

  const chartData = useMemo(() => {
    const raw = activeHistory?.candles ?? [];
    if (raw.length === 0) return [];
    if (activeRange === '1d') {
      return raw.map((c) => ({
        ...c,
        ma50: null,
        ma200: null,
        pe18: null,
        pe22: null,
        pe26: null,
        pe30: null,
      }));
    }
    const enriched = enrichCandlesWithValuationBands(raw, consensus.historicalAnnualCoreEps);
    // Downsample 5Y daily points slightly for crisp tooltip performance while keeping latest point exact
    if (activeRange === '5y' && enriched.length > 350) {
      return enriched.filter((_, idx) => idx % 3 === 0 || idx === enriched.length - 1);
    }
    return enriched;
  }, [activeHistory, activeRange, consensus.historicalAnnualCoreEps]);

  // Price Ladder range calculation
  const ladderMin = Number((verdict.blendedFairValue * 0.65).toFixed(0));
  const ladderMax = Number((verdict.blendedFairValue * 1.38).toFixed(0));
  const pricePosPct = Math.min(
    98,
    Math.max(2, ((core.livePrice - ladderMin) / Math.max(1, ladderMax - ladderMin)) * 100),
  );
  const fairPosPct = Math.min(
    98,
    Math.max(2, ((verdict.blendedFairValue - ladderMin) / Math.max(1, ladderMax - ladderMin)) * 100),
  );

  const kpiCards = [
    {
      label: 'Forward P/E (NTM)',
      value: `${core.forwardPe.toFixed(1)}x`,
      sub: `NTM EPS $${consensus.ntmEpsConsensus.toFixed(2)} · 利率合理中枢 ${verdict.rateAdjustedFairPe.toFixed(1)}x`,
      accent:
        core.forwardPe <= verdict.rateAdjustedFairPe
          ? 'text-emerald-300'
          : 'text-amber-300',
    },
    {
      label: 'Core Operating P/E',
      value: `${core.coreOperatingPe.toFixed(1)}x`,
      sub: `剔除 OI&E 后 Core EPS $${core.ttmCoreOperatingEps.toFixed(2)} (GAAP $${core.ttmGaapEps.toFixed(2)})`,
      accent: 'text-sky-300',
    },
    {
      label: 'EV / NTM EBIT',
      value: `${core.evToNtmEbit.toFixed(1)}x`,
      sub: `EV $${(core.enterpriseValueB / 1000).toFixed(2)}T · 历史中位数 ${consensus.historicalEvEbitMedian.toFixed(1)}x`,
      accent:
        core.evToNtmEbit <= consensus.historicalEvEbitMedian
          ? 'text-emerald-300'
          : 'text-slate-100',
    },
    {
      label: 'PEG (3Y CAGR)',
      value: `${core.pegRatio.toFixed(2)}`,
      sub: `假设 3Y EPS 复合增速 ${consensus.expectedEpsCagr3Y.toFixed(1)}%`,
      accent: core.pegRatio <= 1.25 ? 'text-emerald-300' : 'text-amber-300',
    },
    {
      label: 'Owner Earnings Yield',
      value: `${core.ownerEarningsYieldPct.toFixed(2)}%`,
      sub: `扣除维持性 CapEx & SBC 后 $${core.ttmOwnerEarningsB.toFixed(1)}B (表观 FCF $${core.ttmFcfB.toFixed(1)}B)`,
      accent: 'text-teal-300',
    },
    {
      label: '净股东回报率',
      value: `${core.netShareholderYieldPct.toFixed(2)}%`,
      sub: `TTM 回购 $${core.ttmBuybacksB.toFixed(1)}B - SBC $${core.ttmSbcB.toFixed(1)}B + 分红`,
      accent: core.netShareholderYieldPct >= 0 ? 'text-slate-100' : 'text-amber-300',
    },
    {
      label: '股权风险溢价 (ERP)',
      value: `${core.erpPct >= 0 ? '+' : ''}${core.erpPct.toFixed(2)}%`,
      sub: `盈利收益率 ${core.earningsYieldPct.toFixed(2)}% - 10Y 美债`,
      accent: core.erpPct >= 0.5 ? 'text-emerald-300' : 'text-amber-300',
    },
    {
      label: '相对 S&P 500 估值比',
      value: `${core.relativePeVsSp500.toFixed(2)}x`,
      sub: `GOOG ${core.forwardPe.toFixed(1)}x vs SPX ${consensus.sp500ForwardPe.toFixed(1)}x`,
      accent: core.relativePeVsSp500 < 1 ? 'text-emerald-300' : 'text-slate-100',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Row 1: Temperature Gauge + Executive Verdict */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              综合估值温度计
            </span>
            <span className="rounded bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-400">
              利率 + SOTP + 历史分位
            </span>
          </div>
          <div className="my-2">
            <TemperatureGauge score={verdict.temperatureScore} />
          </div>
          <div className="grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 text-center text-xs">
            <div>
              <div className="text-slate-500">综合公允价</div>
              <div className="font-mono-num text-sm font-semibold text-white">
                ${verdict.blendedFairValue.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">SOTP 基准</div>
              <div className="font-mono-num text-sm font-semibold text-sky-300">
                ${sotp.basePerShare.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">潜在空间</div>
              <div
                className={`font-mono-num text-sm font-semibold ${
                  verdict.fairValueUpsidePct >= 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {verdict.fairValueUpsidePct >= 0 ? '+' : ''}
                {verdict.fairValueUpsidePct.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-slate-200">
                  实时交易决策与估值锚定结论
                </h2>
              </div>
              <span className="text-xs text-slate-400 font-mono-num">
                市值 ${(core.marketCapB / 1000).toFixed(2)}T · 净现金(含股权) ${core.netCashTotalB.toFixed(1)}B
              </span>
            </div>

            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-base font-semibold text-white">{verdict.actionHeadline}</div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                {verdict.actionSummary}
              </p>
              <p className="mt-2 text-xs text-sky-300/90">
                执行建议：{verdict.currentZone.actionHint}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
              <div className="flex items-center justify-between text-xs text-emerald-300/80">
                <span>下一买入触发位</span>
                <ArrowDownRight className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono-num text-lg font-bold text-emerald-300">
                  ${verdict.nextBuyTriggerPrice?.toFixed(2) ?? '--'}
                </span>
                {verdict.distanceToNextBuyPct !== null && (
                  <span
                    className={`font-mono-num text-xs ${
                      verdict.distanceToNextBuyPct >= 0 ? 'text-rose-400/90' : 'text-emerald-400/90'
                    }`}
                  >
                    ({verdict.distanceToNextBuyPct >= 0 ? '+' : ''}
                    {verdict.distanceToNextBuyPct.toFixed(1)}%)
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
              <div className="flex items-center justify-between text-xs text-amber-300/80">
                <span>下一减仓/止盈位</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono-num text-lg font-bold text-amber-300">
                  ${verdict.nextSellTriggerPrice?.toFixed(2) ?? '--'}
                </span>
                {verdict.distanceToNextSellPct !== null && (
                  <span
                    className={`font-mono-num text-xs ${
                      verdict.distanceToNextSellPct >= 0 ? 'text-rose-400/90' : 'text-emerald-400/90'
                    }`}
                  >
                    (+{verdict.distanceToNextSellPct.toFixed(1)}%)
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Reverse DCF 隐含增速</span>
                <Target className="h-3.5 w-3.5 text-sky-400" />
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono-num text-lg font-bold text-slate-100">
                  {reverseDcf.impliedCagr10YPct.toFixed(1)}%
                </span>
                <span
                  className={`text-xs ${
                    reverseDcf.growthSpreadPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {reverseDcf.marginOfSafetyLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: 8 Core KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800/90 bg-[#0f1623] p-3.5 transition hover:border-slate-700"
          >
            <div className="text-xs text-slate-400">{card.label}</div>
            <div className={`mt-1 font-mono-num text-xl font-bold ${card.accent}`}>
              {card.value}
            </div>
            <div className="mt-1 text-[11px] leading-snug text-slate-500">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Row 3: 5-Tier Price Ladder */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              五档动态买卖区间阶梯（随 NTM EPS 与 10Y 美债利率自动漂移）
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              锚定综合公允价值 ${verdict.blendedFairValue.toFixed(2)}：&lt;78% 击球区 · 78–92% 建仓区 · 92–112% 合理区 · 112–125% 减仓区 · &gt;125% 泡沫区
            </p>
          </div>
          <div className="text-xs font-mono-num text-slate-300">
            52周区间: ${technicals.low52W?.toFixed(2) ?? '--'} – ${technicals.high52W?.toFixed(2) ?? '--'}
          </div>
        </div>

        {/* Visual Horizontal Bar */}
        <div className="relative pt-7 pb-6">
          <div className="grid grid-cols-5 h-3.5 rounded-full overflow-hidden border border-slate-800">
            <div className="bg-emerald-500/60" title="击球强买区" />
            <div className="bg-teal-500/55" title="分批建仓区" />
            <div className="bg-sky-500/50" title="合理持有区" />
            <div className="bg-amber-500/55" title="偏高减仓区" />
            <div className="bg-rose-500/60" title="泡沫强卖区" />
          </div>

          {/* Fair Value Marker */}
          <div
            className="absolute top-6 bottom-5 w-px border-l border-dashed border-slate-300/70"
            style={{ left: `${fairPosPct}%` }}
          >
            <span className="absolute -bottom-5 -translate-x-1/2 whitespace-nowrap text-[10px] font-mono-num text-slate-400">
              公允 ${verdict.blendedFairValue.toFixed(0)}
            </span>
          </div>

          {/* Live Price Pin */}
          <div
            className="absolute top-0 flex flex-col items-center -translate-x-1/2"
            style={{ left: `${pricePosPct}%` }}
          >
            <span className="rounded bg-white px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-slate-950 shadow">
              现价 ${core.livePrice.toFixed(2)}
            </span>
            <div className="h-6 w-0.5 bg-white" />
          </div>
        </div>

        <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-5">
          {verdict.zones.map((z) => {
            const isActive = z.id === verdict.currentZone.id;
            const rangeStr =
              z.minPrice === null
                ? `< $${z.maxPrice!.toFixed(2)}`
                : z.maxPrice === null
                  ? `> $${z.minPrice.toFixed(2)}`
                  : `$${z.minPrice.toFixed(0)} – $${z.maxPrice.toFixed(0)}`;
            return (
              <div
                key={z.id}
                className={`rounded-xl border p-3 transition ${
                  isActive
                    ? 'border-sky-400/70 bg-sky-500/10 shadow-[0_0_0_1px_rgba(56,189,248,0.25)]'
                    : 'border-slate-800 bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">{z.shortLabel}</span>
                  {isActive && (
                    <span className="rounded bg-sky-500 px-1.5 py-0.5 text-[10px] font-semibold text-slate-950">
                      当前
                    </span>
                  )}
                </div>
                <div className="mt-1 font-mono-num text-sm font-bold text-white">{rangeStr}</div>
                <div className="mt-1 text-[11px] leading-snug text-slate-400">{z.actionHint}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Row 4: Interactive Price & Valuation Band Chart */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              股价走势与历史核心 P/E 估值通道
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              5Y 通道基于各年度 Core Operating EPS 锚定 18x / 22x / 26x / 30x 价格轨道（剔除股权未实现损益干扰）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeRange !== '1d' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowMA((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition cursor-pointer ${
                    showMA
                      ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  MA50 / MA200
                </button>
                <button
                  type="button"
                  onClick={() => setShowPeBands((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition cursor-pointer ${
                    showPeBands
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  P/E 估值通道
                </button>
              </>
            )}

            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-0.5">
              {(['1d', '3m', '1y', '5y'] as HistoryRange[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChangeRange(r)}
                  className={`rounded-md px-2.5 py-1 text-xs font-mono-num uppercase transition cursor-pointer ${
                    activeRange === r
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="h-[360px] w-full">
          {loadingHistory && chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              正在加载 {activeRange.toUpperCase()} 历史行情...
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  minTickGap={36}
                  axisLine={{ stroke: 'rgba(148,163,184,0.15)' }}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  tickFormatter={(v: number) => `$${v.toFixed(0)}`}
                  width={54}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111d',
                    borderColor: 'rgba(148,163,184,0.25)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    typeof value === 'number' ? `$${value.toFixed(2)}` : String(value ?? ''),
                    String(name ?? ''),
                  ]}
                />

                {activeRange !== '1d' && showPeBands && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="pe30"
                      name="30x 高估线"
                      stroke="#fb7185"
                      strokeDasharray="4 4"
                      dot={false}
                      strokeWidth={1.3}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="pe26"
                      name="26x 偏高线"
                      stroke="#f59e0b"
                      strokeDasharray="4 4"
                      dot={false}
                      strokeWidth={1.2}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="pe22"
                      name="22x 合理中枢"
                      stroke="#94a3b8"
                      strokeDasharray="3 3"
                      dot={false}
                      strokeWidth={1.2}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="pe18"
                      name="18x 击球低估线"
                      stroke="#10b981"
                      strokeDasharray="4 4"
                      dot={false}
                      strokeWidth={1.4}
                      connectNulls
                    />
                  </>
                )}

                {activeRange !== '1d' && showMA && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="ma50"
                      name="MA50"
                      stroke="#c084fc"
                      dot={false}
                      strokeWidth={1.3}
                      connectNulls
                    />
                    <Line
                      type="monotone"
                      dataKey="ma200"
                      name="MA200"
                      stroke="#facc15"
                      dot={false}
                      strokeWidth={1.5}
                      connectNulls
                    />
                  </>
                )}

                <ReferenceLine
                  y={verdict.blendedFairValue}
                  stroke="#34d399"
                  strokeDasharray="6 3"
                  label={{
                    value: `公允 $${verdict.blendedFairValue.toFixed(0)}`,
                    fill: '#34d399',
                    fontSize: 11,
                    position: 'insideTopRight',
                  }}
                />

                <Area
                  type="monotone"
                  dataKey="close"
                  name="GOOG 收盘价"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fill="url(#priceAreaGrad)"
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Row 5: Timing Signals */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-100">技术面与宏观择时信号灯</h3>
          <span className="text-xs text-slate-400 font-mono-num">
            日线 RSI: {technicals.dailyRsi14?.toFixed(1) ?? '--'} · 周线 WMA50: $
            {technicals.wma50?.toFixed(2) ?? '--'}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {verdict.signals.map((sig) => {
            const Icon =
              sig.status === 'bullish'
                ? CheckCircle2
                : sig.status === 'caution'
                  ? AlertTriangle
                  : Info;
            const badgeCls =
              sig.status === 'bullish'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : sig.status === 'caution'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                  : 'border-slate-700 bg-slate-800/60 text-slate-300';
            return (
              <div
                key={sig.id}
                className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <Icon
                    className={`h-4 w-4 mt-0.5 shrink-0 ${
                      sig.status === 'bullish'
                        ? 'text-emerald-400'
                        : sig.status === 'caution'
                          ? 'text-rose-400'
                          : 'text-sky-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-200">{sig.label}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{sig.detail}</div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-md border px-2 py-0.5 font-mono-num text-xs ${badgeCls}`}
                >
                  {sig.valueText}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
