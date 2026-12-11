"use client";

import { ArrowRight, BarChart3, Coins, Layers, Percent } from "lucide-react";
import { PriceActionChart } from "@circle/components/charts/PriceActionChart";
import { ValuationVerdictCard } from "@circle/components/cards/ValuationVerdictCard";
import { HISTORICAL_QUARTERS, WALL_STREET_CONSENSUS } from "@circle/data/crcl-baseline";
import { fmtBillions, fmtMillions, fmtSignedPct, fmtUsd } from "@circle/lib/format";
import type {
  ArcChainDataResponse,
  MarketDataResponse,
  NowcastResult,
  RatesDataResponse,
  StablecoinDataResponse,
  TechnicalIndicators,
  TradingSignalResult,
  ValuationInputs,
  ValuationResult,
} from "@circle/types/crcl";

export type TabKey =
  | "overview"
  | "nowcast"
  | "valuation"
  | "onchain"
  | "arc"
  | "financials"
  | "comps";

interface OverviewTabProps {
  market: MarketDataResponse;
  stablecoins: StablecoinDataResponse;
  rates: RatesDataResponse;
  arc: ArcChainDataResponse;
  nowcast: NowcastResult;
  valuation: ValuationResult;
  inputs: ValuationInputs;
  technicals: TechnicalIndicators;
  signal: TradingSignalResult;
  onSelectTab: (tab: TabKey) => void;
}

export function OverviewTab({
  market,
  stablecoins,
  rates,
  arc,
  nowcast,
  valuation,
  inputs,
  technicals,
  signal,
  onSelectTab,
}: OverviewTabProps) {
  const q3 = HISTORICAL_QUARTERS[HISTORICAL_QUARTERS.length - 1];

  return (
    <div className="space-y-5">
      {/* Top 12-Col Hero Grid: Left 7 Price Action, Right 5 Valuation Verdict */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <PriceActionChart
            history={market.history}
            technicals={technicals}
            signal={signal}
            fairValue={valuation.fairValue}
          />
        </div>
        <div className="xl:col-span-5">
          <ValuationVerdictCard
            currentPrice={market.quote.price}
            valuation={valuation}
            signal={signal}
            usdcCurrentB={stablecoins.usdc.currentB}
            onOpenValuationLab={() => onSelectTab("valuation")}
          />
        </div>
      </div>

      {/* Bottom 4 Summary Action Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Nowcasting */}
        <button
          type="button"
          onClick={() => onSelectTab("nowcast")}
          className="terminal-card terminal-card-hover group rounded-xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300">
              <Percent className="h-3.5 w-3.5" />
              {nowcast.quarterLabel} 实时营收雷达
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-cyan-300" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="tabular-nums text-2xl font-bold text-white">
              {fmtMillions(nowcast.projectedReserveIncomeM)}
            </span>
            <span
              className={`tabular-nums text-xs font-semibold ${
                nowcast.vsQ3ReserveDeltaPct >= 0
                  ? "text-emerald-300"
                  : "text-amber-300"
              }`}
            >
              较 Q3 {fmtSignedPct(nowcast.vsQ3ReserveDeltaPct, 1)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            QTD 日均 USDC {fmtBillions(nowcast.qtdAvgUsdcB)} × 拟合 RRR{" "}
            {nowcast.fittedRrrPct.toFixed(2)}%（SOFR {rates.sofr.latest.toFixed(2)}%）
          </p>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-cyan-400"
              style={{
                width: `${Math.min(
                  100,
                  (nowcast.daysElapsed / nowcast.totalDays) * 100
                )}%`,
              }}
            />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>
              本季进度 {nowcast.daysElapsed}/{nowcast.totalDays} 天
            </span>
            <span>预估核心 EBITDA {fmtMillions(nowcast.projectedRecurringEbitdaM)}</span>
          </div>
        </button>

        {/* Card 2: Core RLDC & Distribution */}
        <button
          type="button"
          onClick={() => onSelectTab("financials")}
          className="terminal-card terminal-card-hover group rounded-xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
              <BarChart3 className="h-3.5 w-3.5" />
              分润留存与经常性 EBITDA
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-emerald-300" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="tabular-nums text-2xl font-bold text-white">
              {inputs.coreRldcMarginPct.toFixed(1)}%
            </span>
            <span className="tabular-nums text-xs text-slate-300">
              年化 EBITDA {fmtMillions(valuation.annualRecurringEbitdaM)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Q3 2026 剔除 $182M ARC 预售后，核心 Reserve RLDC Margin 为{" "}
            {q3.coreRldcMarginPct}%（分润成本占比 ~62.6%）。
          </p>
          <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
            <span>Q3 经常性 EBITDA: ${q3.recurringEbitdaM}M</span>
            <span>模型假设 OpEx: ${inputs.annualOpexM}M/年</span>
          </div>
        </button>

        {/* Card 3: On-chain USDC & Market Share */}
        <button
          type="button"
          onClick={() => onSelectTab("onchain")}
          className="terminal-card terminal-card-hover group rounded-xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300">
              <Coins className="h-3.5 w-3.5" />
              USDC 链上实况与份额
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-sky-300" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="tabular-nums text-2xl font-bold text-white">
              {fmtBillions(stablecoins.usdc.currentB)}
            </span>
            <span
              className={`tabular-nums text-xs font-semibold ${
                stablecoins.usdc.change30dPct >= 0
                  ? "text-emerald-300"
                  : "text-rose-300"
              }`}
            >
              30D {fmtSignedPct(stablecoins.usdc.change30dPct, 2)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            全稳定币市占 {stablecoins.usdc.sharePct.toFixed(1)}% · Arc 链原生沉淀{" "}
            {fmtBillions(arc.stablecoins.usdB)}
          </p>
          <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
            <span>
              7D 净变: {stablecoins.usdc.change7dB >= 0 ? "+" : ""}
              {stablecoins.usdc.change7dB.toFixed(2)}B
            </span>
            <span>全市场总盘: {fmtBillions(stablecoins.totalMarketB)}</span>
          </div>
        </button>

        {/* Card 4: Arc Chain & Second Curve */}
        <button
          type="button"
          onClick={() => onSelectTab("arc")}
          className="terminal-card terminal-card-hover group rounded-xl p-4 text-left"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-purple-300">
              <Layers className="h-3.5 w-3.5" />
              Arc L1 生态 & 第二曲线
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-purple-300" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="tabular-nums text-2xl font-bold text-white">
              {fmtBillions(arc.stablecoins.totalB, 2)}
            </span>
            <span className="tabular-nums text-xs font-semibold text-purple-300">
              TVL ${arc.tvl.currentM.toFixed(0)}M (#{arc.tvl.rank ?? "--"})
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Arc 30D DEX ${arc.dex.volume30dM.toFixed(0)}M · CPN $41.3B · USYC $2.4B
          </p>
          <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
            <span>街区均价目标: {fmtUsd(WALL_STREET_CONSENSUS.avgTarget, 1)}</span>
            <span className="text-purple-300">进入 Arc 链监测 →</span>
          </div>
        </button>
      </div>
    </div>
  );
}
