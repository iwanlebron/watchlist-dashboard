import { Gauge, RotateCcw, ShieldAlert, Sparkles, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { HISTORICAL_VALUATION_BANDS } from '../data/tencentData';
import {
  computeActionSignal,
  computeCoreValuation,
  computeReverseDcf,
  computeSensitivityMatrix,
  computeSotpScenarios,
  formatSignedPct,
  formatYi,
  type TtmMetrics,
  type ValuationStatus,
} from '../lib/valuation';
import type {
  MarketSnapshot,
  QuarterlyFinancial,
  ValuationAssumptions,
} from '../types/financials';

interface OverviewValuationTabProps {
  market: MarketSnapshot;
  ttm: TtmMetrics;
  latestQuarter: QuarterlyFinancial;
  assumptions: ValuationAssumptions;
  onAssumptionsChange: (patch: Partial<ValuationAssumptions>) => void;
  onMarketChange: (patch: Partial<MarketSnapshot>) => void;
  onResetAssumptions: () => void;
}

interface SliderRowProps {
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  hint?: string;
  onChange: (v: number) => void;
}

function SliderRow({
  label,
  valueLabel,
  value,
  min,
  max,
  step,
  hint,
  onChange,
}: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono font-semibold text-sky-300 tabular-nums">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="terminal-slider w-full"
      />
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function OverviewValuationTab({
  market,
  ttm,
  latestQuarter,
  assumptions,
  onAssumptionsChange,
  onMarketChange,
  onResetAssumptions,
}: OverviewValuationTabProps) {
  const coreVal = computeCoreValuation(market, ttm, latestQuarter, assumptions);
  const scenarios = computeSotpScenarios(market, ttm, latestQuarter, assumptions);
  const sensitivity = computeSensitivityMatrix(market, ttm, latestQuarter, assumptions);
  const actionSignal = computeActionSignal(market, ttm, latestQuarter, assumptions);

  // 将现价按五档边界分段线性映射到 [2%, 98%]，确保浮标精准落在对应色带中
  const mapPriceToRulerPct = (price: number): number => {
    const { strongBuyMaxHkd, buyMaxHkd, trimMinHkd, strongSellMinHkd } = actionSignal.thresholds;
    const minAnchor = strongBuyMaxHkd * 0.78;
    const maxAnchor = strongSellMinHkd * 1.22;
    if (price <= strongBuyMaxHkd) {
      const ratio = (price - minAnchor) / Math.max(1, strongBuyMaxHkd - minAnchor);
      return Math.min(20, Math.max(2, ratio * 20));
    }
    if (price <= buyMaxHkd) {
      const ratio = (price - strongBuyMaxHkd) / Math.max(1, buyMaxHkd - strongBuyMaxHkd);
      return 20 + ratio * 20;
    }
    if (price < trimMinHkd) {
      const ratio = (price - buyMaxHkd) / Math.max(1, trimMinHkd - buyMaxHkd);
      return 40 + ratio * 20;
    }
    if (price < strongSellMinHkd) {
      const ratio = (price - trimMinHkd) / Math.max(1, strongSellMinHkd - trimMinHkd);
      return 60 + ratio * 20;
    }
    const ratio = (price - strongSellMinHkd) / Math.max(1, maxAnchor - strongSellMinHkd);
    return Math.min(98, Math.max(80, 80 + ratio * 20));
  };

  const currentMarkerPct = mapPriceToRulerPct(market.priceHkd);

  const statusToneMap: Record<
    ValuationStatus,
    { badge: string; border: string; bg: string; text: string }
  > = {
    strong_buy: {
      badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
      border: 'border-emerald-500/40',
      bg: 'bg-emerald-500/10',
      text: 'text-emerald-300',
    },
    buy: {
      badge: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
      border: 'border-sky-500/40',
      bg: 'bg-sky-500/10',
      text: 'text-sky-300',
    },
    hold: {
      badge: 'border-slate-600 bg-slate-800 text-slate-200',
      border: 'border-slate-600',
      bg: 'bg-slate-800/70',
      text: 'text-slate-200',
    },
    trim: {
      badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
      border: 'border-amber-500/40',
      bg: 'bg-amber-500/10',
      text: 'text-amber-300',
    },
    strong_sell: {
      badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
      border: 'border-rose-500/40',
      bg: 'bg-rose-500/10',
      text: 'text-rose-300',
    },
  };
  const currentTone = statusToneMap[actionSignal.status];

  const reverseDcfBaseFcf = assumptions.useNormalizedAiProfit
    ? ttm.normalizedFcfRmbYi
    : ttm.reportedFcfRmbYi > 0
      ? ttm.reportedFcfRmbYi
      : ttm.normalizedFcfRmbYi;

  const reverseDcfCagr = computeReverseDcf(
    coreVal.coreImpliedCapRmbYi,
    reverseDcfBaseFcf,
    assumptions.waccPct,
    assumptions.terminalGrowthPct,
    5,
  );

  const baseScenario = scenarios[1];

  // 市值拆解比例（处理 netCash < 0 的净负债情况，使可视化严格可控）
  const totalBase = Math.max(1, coreVal.marketCapRmbYi);
  const portfolioBarPct = Math.min(80, Math.max(0, (coreVal.portfolioAdjRmbYi / totalBase) * 100));
  const netCashBarPct =
    coreVal.netCashRmbYi > 0 ? Math.min(20, (coreVal.netCashRmbYi / totalBase) * 100) : 0;
  const coreBarPct = Math.max(0, 100 - portfolioBarPct - netCashBarPct);

  const reverseDcfMood =
    reverseDcfCagr === null
      ? { label: '参数待校准', color: 'text-slate-400' }
      : reverseDcfCagr < 4
        ? { label: '市场定价偏悲观', color: 'text-emerald-400' }
        : reverseDcfCagr <= 10
          ? { label: '隐含预期温和理性', color: 'text-sky-400' }
          : { label: '市场定价偏乐观', color: 'text-amber-400' };

  const coreBand = HISTORICAL_VALUATION_BANDS[0];

  return (
    <div className="space-y-5">
      {/* 顶部 4 张核心 KPI 卡片 */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: 总市值与现价 */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>总市值（港币 / 人民币）</span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {market.sharesYi.toFixed(1)} 亿股
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-white tabular-nums">
              {formatYi(coreVal.marketCapHkdYi, 0)}
            </span>
            <span className="text-xs text-slate-400">亿港元</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>折合人民币：{formatYi(coreVal.marketCapRmbYi, 0)} 亿元</span>
            <span
              className={
                baseScenario.upsidePct >= 0 ? 'text-emerald-400 font-medium' : 'text-rose-400 font-medium'
              }
            >
              Base {formatSignedPct(baseScenario.upsidePct)}
            </span>
          </div>
        </div>

        {/* Card 2: 主业 Core PE vs 表观 PE */}
        <div className="rounded-xl border border-sky-500/30 bg-[#0f1624] p-4 shadow-[0_0_24px_-12px_rgba(56,189,248,0.35)]">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="text-sky-300 font-medium">主业隐含 Core PE</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              表观 PE {coreVal.headlinePE ? `${coreVal.headlinePE.toFixed(1)}x` : '--'}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-sky-300 tabular-nums">
              {coreVal.corePE ? `${coreVal.corePE.toFixed(2)}x` : '--'}
            </span>
            <span className="text-xs text-slate-400">
              5Y 分位约 {coreVal.corePePercentile5y.toFixed(0)}%
            </span>
          </div>
          <div className="mt-2">
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-sky-400 transition-all"
                style={{ width: `${coreVal.corePePercentile5y}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-500 tabular-nums">
              <span>5Y 极值 {coreBand.min5y}x</span>
              <span>中位数 {coreBand.median5y}x</span>
              <span>{coreBand.max5y}x</span>
            </div>
          </div>
        </div>

        {/* Card 3: 股东总回报率 TSR vs 美债 */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>股东总回报率 (TSR Yield)</span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              10Y 美债 {market.us10yYieldPct.toFixed(2)}%
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {coreVal.tsrYieldPct.toFixed(2)}%
            </span>
            <span className="text-xs text-slate-400 tabular-nums">
              正常化 FCF Yield {coreVal.normalizedFcfYieldPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400 tabular-nums">
            <span>
              股息 {coreVal.dividendYieldPct.toFixed(2)}% + 回购 {coreVal.buybackYieldPct.toFixed(2)}%
            </span>
            <span className="text-slate-300">
              主业 ERP {coreVal.coreErpVsUs10yPct !== null ? formatSignedPct(coreVal.coreErpVsUs10yPct) : '--'}
            </span>
          </div>
        </div>

        {/* Card 4: Reverse DCF 隐含增速 */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Reverse DCF 隐含 5Y FCF 增速</span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              WACC {assumptions.waccPct.toFixed(1)}%
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-white tabular-nums">
              {reverseDcfCagr !== null ? formatSignedPct(reverseDcfCagr, 1) : '--'}
            </span>
            <span className={`text-xs font-medium ${reverseDcfMood.color}`}>
              {reverseDcfMood.label}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400 tabular-nums">
            按正常化 FCF {formatYi(reverseDcfBaseFcf, 0)} 亿反推主业隐含估值 {formatYi(coreVal.coreImpliedCapRmbYi, 0)} 亿
          </p>
        </div>
      </section>

      {/* 高估/低估多因子综合诊断 & 五档买卖点位带 */}
      <section className={`rounded-xl border bg-[#0f1624] p-5 ${currentTone.border}`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* 左侧：核心定性判定与安全边际 */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Target className="h-3.5 w-3.5 text-sky-400" />
                高估 / 低估综合诊断与买卖区间
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${currentTone.badge}`}>
                {actionSignal.verdictLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-4 pt-0.5">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs text-slate-400">
                  {actionSignal.marginOfSafetyPct >= 0 ? '安全边际（较 Base 折价）' : '高估溢价（较 Base 溢价）'}
                </span>
                <span
                  className={`font-mono text-xl font-bold tabular-nums ${
                    actionSignal.marginOfSafetyPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {actionSignal.marginOfSafetyPct >= 0 ? '+' : ''}
                  {actionSignal.marginOfSafetyPct.toFixed(1)}%
                </span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                现价 HK${market.priceHkd.toFixed(1)} vs Base 合理中枢 HK${actionSignal.fairPriceHkd.toFixed(1)}
              </span>
            </div>
          </div>

          {/* 右侧：多因子温度计 */}
          <div className="w-full lg:w-80 rounded-lg border border-slate-800 bg-slate-900/70 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                <Gauge className="h-3.5 w-3.5 text-sky-400" />
                多因子估值温度计
              </span>
              <span className={`font-mono text-sm font-bold tabular-nums ${currentTone.text}`}>
                {actionSignal.temperatureScore}° / 100°
              </span>
            </div>
            <div className="relative mt-2 h-2.5 w-full rounded-full bg-gradient-to-r from-emerald-500 via-sky-400 via-50% to-rose-500">
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-2 rounded-sm border border-slate-950 bg-white shadow"
                style={{ left: `${actionSignal.temperatureScore}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-500">
              <span>0° 极度冰点</span>
              <span>50° 合理中枢</span>
              <span>100° 过热泡沫</span>
            </div>
          </div>
        </div>

        {/* 3 条动态诊断结论 */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {actionSignal.diagnosisPoints.map((pt) => {
            const ptTone =
              pt.tone === 'emerald'
                ? 'border-emerald-500/25 bg-emerald-500/5'
                : pt.tone === 'rose'
                  ? 'border-rose-500/25 bg-rose-500/5'
                  : pt.tone === 'amber'
                    ? 'border-amber-500/25 bg-amber-500/5'
                    : 'border-sky-500/25 bg-sky-500/5';
            return (
              <div key={pt.label} className={`rounded-lg border p-3 ${ptTone}`}>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <ShieldAlert className="h-3.5 w-3.5 text-slate-300 shrink-0" />
                  {pt.label}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{pt.detail}</p>
              </div>
            );
          })}
        </div>

        {/* 横向五段式买卖价格标尺 */}
        <div className="mt-5 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-200">五档买卖价格区间标尺（HKD / 股）</span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              重仓买点 ≤ {actionSignal.thresholds.strongBuyMaxHkd.toFixed(0)} · 建仓 ≤ {actionSignal.thresholds.buyMaxHkd.toFixed(0)} · 减仓 ≥ {actionSignal.thresholds.trimMinHkd.toFixed(0)} · 止盈 ≥ {actionSignal.thresholds.strongSellMinHkd.toFixed(0)}
            </span>
          </div>

          <div className="relative mt-6 mb-5">
            {/* 现价浮标 */}
            <div
              className="absolute -top-6 -translate-x-1/2 z-10 flex flex-col items-center transition-all"
              style={{ left: `${currentMarkerPct}%` }}
            >
              <span className="whitespace-nowrap rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950 shadow tabular-nums">
                现价 HK${market.priceHkd.toFixed(1)}
              </span>
              <span className="h-2 w-0.5 bg-white" />
            </div>

            {/* 五段色带 */}
            <div className="grid h-7 w-full grid-cols-5 overflow-hidden rounded-lg border border-slate-800 text-[11px] font-medium">
              <div className="flex items-center justify-center bg-emerald-500/25 text-emerald-200 border-r border-slate-800/80">
                重仓买入
              </div>
              <div className="flex items-center justify-center bg-sky-500/20 text-sky-200 border-r border-slate-800/80">
                分批建仓
              </div>
              <div className="flex items-center justify-center bg-slate-700/40 text-slate-200 border-r border-slate-800/80">
                持有观察
              </div>
              <div className="flex items-center justify-center bg-amber-500/20 text-amber-200 border-r border-slate-800/80">
                分批减仓
              </div>
              <div className="flex items-center justify-center bg-rose-500/25 text-rose-200">
                止盈警惕
              </div>
            </div>

            {/* 边界刻度 */}
            <div className="relative mt-1.5 h-4 font-mono text-[10px] text-slate-400 tabular-nums">
              <span className="absolute left-[20%] -translate-x-1/2">
                HK${actionSignal.thresholds.strongBuyMaxHkd.toFixed(0)}
              </span>
              <span className="absolute left-[40%] -translate-x-1/2">
                HK${actionSignal.thresholds.buyMaxHkd.toFixed(0)}
              </span>
              <span className="absolute left-[50%] -translate-x-1/2 text-sky-300 font-semibold">
                中枢 {actionSignal.thresholds.fairPriceHkd.toFixed(0)}
              </span>
              <span className="absolute left-[60%] -translate-x-1/2">
                HK${actionSignal.thresholds.trimMinHkd.toFixed(0)}
              </span>
              <span className="absolute left-[80%] -translate-x-1/2">
                HK${actionSignal.thresholds.strongSellMinHkd.toFixed(0)}
              </span>
            </div>
          </div>

          {/* 五档买卖点位明细表 */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">估值区间</th>
                  <th className="px-2 py-2 font-medium">价格带 (HKD)</th>
                  <th className="px-2 py-2 font-medium text-right">边界隐含 Core PE</th>
                  <th className="px-2 py-2 font-medium text-right">距现价空间</th>
                  <th className="px-2 py-2 font-medium text-center">参考仓位</th>
                  <th className="pl-3 py-2 font-medium">操作纪律</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {actionSignal.zones.map((z) => {
                  const rangeStr =
                    z.minPriceHkd === null
                      ? `≤ HK$${z.maxPriceHkd!.toFixed(0)}`
                      : z.maxPriceHkd === null
                        ? `≥ HK$${z.minPriceHkd.toFixed(0)}`
                        : `HK$${z.minPriceHkd.toFixed(0)} – ${z.maxPriceHkd.toFixed(0)}`;

                  return (
                    <tr
                      key={z.key}
                      className={
                        z.isCurrent
                          ? `${currentTone.bg} font-medium`
                          : 'hover:bg-slate-900/40 transition-colors'
                      }
                    >
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <span className={z.isCurrent ? currentTone.text : 'text-slate-200'}>
                            {z.label}
                          </span>
                          {z.isCurrent && (
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${currentTone.badge}`}
                            >
                              当前所处
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2 font-mono text-slate-200 tabular-nums">
                        {rangeStr}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-sky-300 tabular-nums">
                        {z.impliedCorePe !== null ? `${z.impliedCorePe.toFixed(1)}x` : '--'}
                      </td>
                      <td
                        className={`px-2 py-2 text-right font-mono tabular-nums ${
                          z.distanceFromCurrentPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {formatSignedPct(z.distanceFromCurrentPct, 1)}
                      </td>
                      <td className="px-2 py-2 text-center font-mono text-slate-300 tabular-nums">
                        {z.suggestedPosition}
                      </td>
                      <td className="pl-3 py-2 text-slate-400">{z.actionNote}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 双栏核心工作区：左侧拆解与敏感性，右侧交互式沙盒 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* 左栏 7 列 */}
        <div className="space-y-5 lg:col-span-7">
          {/* 1. 市值拆解透视图 */}
          <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  市值结构拆解（SOTP 减法透视 Core PE）
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  把投资组合与净现金从总市值剥离，还原市场对腾讯核心主业的真实定价
                </p>
              </div>
              <span className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-300 tabular-nums">
                投资资产占市值 {coreVal.portfolioRatioPct.toFixed(1)}%
              </span>
            </div>

            {/* 比例条 */}
            <div className="mt-4">
              <div className="flex h-7 w-full overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                <div
                  className="flex items-center justify-center bg-sky-500/80 text-[11px] font-semibold text-slate-950 transition-all"
                  style={{ width: `${coreBarPct}%` }}
                  title={`主业隐含市值 ${formatYi(coreVal.coreImpliedCapRmbYi)} 亿元`}
                >
                  {coreBarPct > 18 ? `主业隐含 ${coreBarPct.toFixed(0)}%` : ''}
                </div>
                <div
                  className="flex items-center justify-center bg-violet-500/80 text-[11px] font-semibold text-white transition-all"
                  style={{ width: `${portfolioBarPct}%` }}
                  title={`折价后投资组合 ${formatYi(coreVal.portfolioAdjRmbYi)} 亿元`}
                >
                  {portfolioBarPct > 14 ? `折价投资 ${portfolioBarPct.toFixed(0)}%` : ''}
                </div>
                {netCashBarPct > 0 && (
                  <div
                    className="flex items-center justify-center bg-emerald-500/75 text-[11px] font-semibold text-slate-950 transition-all"
                    style={{ width: `${netCashBarPct}%` }}
                    title={`净现金 ${formatYi(coreVal.netCashRmbYi)} 亿元`}
                  >
                    {netCashBarPct > 6 ? '现金' : ''}
                  </div>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-2.5">
                  <div className="text-[11px] text-slate-400">总市值 (RMB)</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-white tabular-nums">
                    {formatYi(coreVal.marketCapRmbYi, 0)} 亿
                  </div>
                </div>
                <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-2.5">
                  <div className="text-[11px] text-violet-300">折价后投资组合</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-violet-200 tabular-nums">
                    {formatYi(coreVal.portfolioAdjRmbYi, 0)} 亿
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">
                    原值 {formatYi(coreVal.portfolioRawRmbYi, 0)} 亿
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-2.5">
                  <div className="text-[11px] text-slate-400">
                    {coreVal.netCashRmbYi >= 0 ? '净现金头寸' : '净负债（AI 预付）'}
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                      coreVal.netCashRmbYi >= 0 ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {formatYi(coreVal.netCashRmbYi, 0)} 亿
                  </div>
                </div>
                <div className="rounded-lg border border-sky-500/25 bg-sky-500/5 p-2.5">
                  <div className="text-[11px] text-sky-300">主业隐含市值</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-sky-200 tabular-nums">
                    {formatYi(coreVal.coreImpliedCapRmbYi, 0)} 亿
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">
                    对应核心利润 {formatYi(coreVal.coreProfitBaseRmbYi, 0)} 亿
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. 三情景目标价卡片 */}
          <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                合理股价区间推演（{assumptions.method === 'core_pe' ? '主业 Core PE 法' : '分部 SOTP 法'}）
              </h2>
              <span className="text-xs text-slate-400 tabular-nums">
                现价锚定 HK${market.priceHkd.toFixed(2)}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {scenarios.map((sc) => {
                const isUp = sc.upsidePct >= 0;
                const borderTone =
                  sc.key === 'base'
                    ? 'border-sky-500/40 bg-sky-500/5'
                    : sc.key === 'bull'
                      ? 'border-emerald-500/25 bg-emerald-500/5'
                      : 'border-slate-800 bg-slate-900/50';
                return (
                  <div key={sc.key} className={`rounded-xl border p-3.5 ${borderTone}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-300">{sc.label}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {sc.coreMultiple}x
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                      <span className="font-mono text-xl font-bold text-white tabular-nums">
                        HK${sc.targetPriceHkd.toFixed(1)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums ${
                          isUp ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                        {formatSignedPct(sc.upsidePct, 1)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      {sc.description}
                    </p>
                    <div className="mt-2 pt-2 border-t border-slate-800/80 flex justify-between text-[10px] text-slate-500 tabular-nums">
                      <span>利润增速 {formatSignedPct(sc.growthPct, 0)}</span>
                      <span>折价 {sc.discountFactorLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. 5x5 估值敏感性热力矩阵 */}
          <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  估值敏感性矩阵（主业目标 PE × 投资组合综合折价率）
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  单元格显示隐含目标股价（HKD）与相对当前股价的预期空间
                </p>
              </div>
              <span className="text-[11px] text-slate-400 tabular-nums">
                基于未来 1 年利润增速 {formatSignedPct(assumptions.nextYearGrowthPct, 0)}
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 text-left font-medium">主业 PE \ 组合折价</th>
                    {sensitivity.discountSteps.map((disc) => (
                      <th key={disc} className="px-2 py-2 text-center font-mono font-medium tabular-nums">
                        折价 {disc}%
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {sensitivity.rows.map((row, rIdx) => {
                    const pe = sensitivity.peSteps[rIdx];
                    return (
                      <tr key={pe}>
                        <td className="py-2 pr-3 font-mono font-semibold text-slate-300 tabular-nums">
                          {pe.toFixed(0)}x
                        </td>
                        {row.map((cell) => {
                          const up = cell.upsidePct;
                          const cellStyle =
                            up >= 25
                              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/30'
                              : up >= 8
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                                : up >= -5
                                  ? 'bg-slate-800/70 text-slate-200 border-slate-700/50'
                                  : 'bg-rose-500/15 text-rose-300 border-rose-500/25';

                          const isClosestBase =
                            Math.abs(cell.pe - assumptions.targetCorePE) < 1 &&
                            Math.abs(cell.discountPct - assumptions.listedDiscountPct) <= 5;

                          return (
                            <td key={`${cell.pe}-${cell.discountPct}`} className="p-1">
                              <div
                                className={`rounded-md border px-2 py-1.5 text-center font-mono tabular-nums ${cellStyle} ${
                                  isClosestBase ? 'ring-1 ring-sky-400' : ''
                                }`}
                              >
                                <div className="font-semibold">HK${cell.targetPriceHkd.toFixed(0)}</div>
                                <div className="text-[10px] opacity-85">
                                  {formatSignedPct(cell.upsidePct, 0)}
                                </div>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 右栏 5 列：交互式估值沙盒面板 */}
        <aside className="rounded-xl border border-slate-800 bg-[#0f1624] p-5 lg:col-span-5 h-fit">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">交互式估值沙盒</h2>
              <p className="text-xs text-slate-400 mt-0.5">调节核心估值参数，实时重算安全边际</p>
            </div>
            <button
              type="button"
              onClick={onResetAssumptions}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              重置默认
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {/* 模式切换 */}
            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-300">主业估值模型</div>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-900 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => onAssumptionsChange({ method: 'core_pe' })}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    assumptions.method === 'core_pe'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  主业 Core PE 快捷法
                </button>
                <button
                  type="button"
                  onClick={() => onAssumptionsChange({ method: 'sotp' })}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    assumptions.method === 'sotp'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  分部 SOTP 精细法
                </button>
              </div>
            </div>

            {/* AI 正常化利润口径开关 */}
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    剔除前期 AI 训练/算力费用（正常化利润）
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Q3 2026 财报披露剔除新 AI 投入后经营利润 +8%，开启后按稳态盈利能力重估
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={assumptions.useNormalizedAiProfit}
                  onChange={(e) =>
                    onAssumptionsChange({ useNormalizedAiProfit: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 accent-amber-400 cursor-pointer"
                />
              </label>
              {assumptions.useNormalizedAiProfit && (
                <div className="mt-3 pt-2.5 border-t border-amber-500/20">
                  <SliderRow
                    label="主业利润还原幅度"
                    valueLabel={`+${assumptions.aiProfitAdjustPct.toFixed(0)}%`}
                    value={assumptions.aiProfitAdjustPct}
                    min={0}
                    max={20}
                    step={1}
                    onChange={(v) => onAssumptionsChange({ aiProfitAdjustPct: v })}
                  />
                </div>
              )}
            </div>

            {assumptions.method === 'core_pe' ? (
              <SliderRow
                label="主业目标 Core PE"
                valueLabel={`${assumptions.targetCorePE.toFixed(1)}x`}
                value={assumptions.targetCorePE}
                min={8}
                max={22}
                step={0.5}
                hint="5 年 Core PE 中位数约 13.8x；外资风险偏好低时常在 10x–13x 区间"
                onChange={(v) => onAssumptionsChange({ targetCorePE: v })}
              />
            ) : (
              <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-900/50 p-3">
                <div className="text-[11px] font-medium text-sky-300">SOTP 分部目标 PE 倍数</div>
                <SliderRow
                  label="增值服务（游戏 + 社交）"
                  valueLabel={`${assumptions.sotpVasMultiple.toFixed(1)}x`}
                  value={assumptions.sotpVasMultiple}
                  min={8}
                  max={20}
                  step={0.5}
                  onChange={(v) => onAssumptionsChange({ sotpVasMultiple: v })}
                />
                <SliderRow
                  label="营销服务（AI 广告 + 视频号）"
                  valueLabel={`${assumptions.sotpMarketingMultiple.toFixed(1)}x`}
                  value={assumptions.sotpMarketingMultiple}
                  min={10}
                  max={28}
                  step={0.5}
                  onChange={(v) => onAssumptionsChange({ sotpMarketingMultiple: v })}
                />
                <SliderRow
                  label="金融科技与企业服务（微信支付 + 云）"
                  valueLabel={`${assumptions.sotpFbsMultiple.toFixed(1)}x`}
                  value={assumptions.sotpFbsMultiple}
                  min={8}
                  max={24}
                  step={0.5}
                  onChange={(v) => onAssumptionsChange({ sotpFbsMultiple: v })}
                />
              </div>
            )}

            <SliderRow
              label="未来 1 年主业核心利润预期增速"
              valueLabel={`${assumptions.nextYearGrowthPct >= 0 ? '+' : ''}${assumptions.nextYearGrowthPct.toFixed(0)}%`}
              value={assumptions.nextYearGrowthPct}
              min={-10}
              max={25}
              step={1}
              onChange={(v) => onAssumptionsChange({ nextYearGrowthPct: v })}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SliderRow
                label="上市投资折价率"
                valueLabel={`${assumptions.listedDiscountPct.toFixed(0)}%`}
                value={assumptions.listedDiscountPct}
                min={0}
                max={50}
                step={5}
                onChange={(v) => onAssumptionsChange({ listedDiscountPct: v })}
              />
              <SliderRow
                label="非上市投资折价率"
                valueLabel={`${assumptions.unlistedDiscountPct.toFixed(0)}%`}
                value={assumptions.unlistedDiscountPct}
                min={0}
                max={60}
                step={5}
                onChange={(v) => onAssumptionsChange({ unlistedDiscountPct: v })}
              />
            </div>

            <div className="border-t border-slate-800 pt-3.5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SliderRow
                  label="Reverse DCF WACC"
                  valueLabel={`${assumptions.waccPct.toFixed(1)}%`}
                  value={assumptions.waccPct}
                  min={7.5}
                  max={13.5}
                  step={0.5}
                  onChange={(v) => onAssumptionsChange({ waccPct: v })}
                />
                <SliderRow
                  label="永续增长率 (g)"
                  valueLabel={`${assumptions.terminalGrowthPct.toFixed(1)}%`}
                  value={assumptions.terminalGrowthPct}
                  min={1.0}
                  max={4.5}
                  step={0.5}
                  onChange={(v) => onAssumptionsChange({ terminalGrowthPct: v })}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SliderRow
                  label="年度回购规模预估"
                  valueLabel={`${market.annualBuybackEstHkdYi.toFixed(0)} 亿港元`}
                  value={market.annualBuybackEstHkdYi}
                  min={200}
                  max={1200}
                  step={50}
                  onChange={(v) => onMarketChange({ annualBuybackEstHkdYi: v })}
                />
                <SliderRow
                  label="CNY/HKD 汇率"
                  valueLabel={market.cnyToHkd.toFixed(4)}
                  value={market.cnyToHkd}
                  min={1.05}
                  max={1.25}
                  step={0.005}
                  onChange={(v) => onMarketChange({ cnyToHkd: v })}
                />
              </div>
            </div>

            {/* 买卖点位安全边际与溢价阈值 */}
            <div className="border-t border-slate-800 pt-3.5 space-y-3">
              <div className="text-[11px] font-medium text-sky-300">
                买卖点位安全边际 / 溢价阈值（相对 Base 中枢）
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SliderRow
                  label="重仓击球折价阈值"
                  valueLabel={`-${assumptions.strongBuyMarginPct.toFixed(0)}%`}
                  value={assumptions.strongBuyMarginPct}
                  min={20}
                  max={45}
                  step={5}
                  onChange={(v) =>
                    onAssumptionsChange({
                      strongBuyMarginPct: v,
                      buyMarginPct: Math.min(assumptions.buyMarginPct, v - 5),
                    })
                  }
                />
                <SliderRow
                  label="左侧建仓折价阈值"
                  valueLabel={`-${assumptions.buyMarginPct.toFixed(0)}%`}
                  value={assumptions.buyMarginPct}
                  min={5}
                  max={25}
                  step={5}
                  onChange={(v) =>
                    onAssumptionsChange({
                      buyMarginPct: v,
                      strongBuyMarginPct: Math.max(assumptions.strongBuyMarginPct, v + 5),
                    })
                  }
                />
                <SliderRow
                  label="偏高减仓溢价阈值"
                  valueLabel={`+${assumptions.trimPremiumPct.toFixed(0)}%`}
                  value={assumptions.trimPremiumPct}
                  min={5}
                  max={30}
                  step={5}
                  onChange={(v) =>
                    onAssumptionsChange({
                      trimPremiumPct: v,
                      strongSellPremiumPct: Math.max(assumptions.strongSellPremiumPct, v + 5),
                    })
                  }
                />
                <SliderRow
                  label="显著高估止盈阈值"
                  valueLabel={`+${assumptions.strongSellPremiumPct.toFixed(0)}%`}
                  value={assumptions.strongSellPremiumPct}
                  min={20}
                  max={60}
                  step={5}
                  onChange={(v) =>
                    onAssumptionsChange({
                      strongSellPremiumPct: v,
                      trimPremiumPct: Math.min(assumptions.trimPremiumPct, v - 5),
                    })
                  }
                />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
