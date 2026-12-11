"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HISTORICAL_QUARTERS } from "@circle/data/crcl-baseline";
import { fmtBillions, fmtMillions } from "@circle/lib/format";
import { simulateCoinbaseSplit } from "@circle/lib/valuation";
import type {
  ArcChainDataResponse,
  StablecoinDataResponse,
} from "@circle/types/crcl";

interface FinancialsGrowthTabProps {
  stablecoins: StablecoinDataResponse;
  arc?: ArcChainDataResponse;
  liveRrrPct: number;
  onOpenArcTab?: () => void;
}

export function FinancialsGrowthTab({
  stablecoins,
  arc,
  liveRrrPct,
  onOpenArcTab,
}: FinancialsGrowthTabProps) {
  const [excludeOneTime, setExcludeOneTime] = useState(true);
  const [coinbaseOnPlatformPct, setCoinbaseOnPlatformPct] = useState(19);
  const [circleOnPlatformPct, setCircleOnPlatformPct] = useState(14);
  const [otherPartnerPct, setOtherPartnerPct] = useState(8);

  const chartData = useMemo(
    () =>
      HISTORICAL_QUARTERS.map((q) => ({
        quarter: q.quarter,
        reserveIncomeM: q.reserveIncomeM,
        nonInterestM: excludeOneTime ? q.recurringOtherM : q.otherRevenueM,
        distributionCostsM: q.distributionCostsM,
        ebitdaM: excludeOneTime ? q.recurringEbitdaM : q.adjEbitdaM,
        rldcMarginPct: excludeOneTime ? q.coreRldcMarginPct : q.rldcMarginPct,
      })),
    [excludeOneTime]
  );

  const splitSim = useMemo(
    () =>
      simulateCoinbaseSplit(
        stablecoins.usdc.currentB,
        liveRrrPct,
        coinbaseOnPlatformPct,
        circleOnPlatformPct,
        otherPartnerPct
      ),
    [
      stablecoins.usdc.currentB,
      liveRrrPct,
      coinbaseOnPlatformPct,
      circleOnPlatformPct,
      otherPartnerPct,
    ]
  );

  const q3 = HISTORICAL_QUARTERS[HISTORICAL_QUARTERS.length - 1];

  return (
    <div className="space-y-5">
      {/* Financial Trend + One-time Toggle */}
      <div className="terminal-card rounded-xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              CRCL 季度财务漏斗与利润留存趋势（Q3 2025 – Q3 2026）
            </h3>
            <p className="text-[11px] text-slate-400">
              Q3 2026 含一次性 ARC 代币预售收入 $182M，建议默认按剔除口径评估核心盈利质量
            </p>
          </div>
          <div className="flex rounded-lg border border-slate-800 bg-slate-950/70 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setExcludeOneTime(true)}
              className={`rounded-md px-2.5 py-1 transition ${
                excludeOneTime
                  ? "bg-cyan-500/20 font-semibold text-cyan-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              剔除一次性项 (核心口径)
            </button>
            <button
              type="button"
              onClick={() => setExcludeOneTime(false)}
              className={`rounded-md px-2.5 py-1 transition ${
                !excludeOneTime
                  ? "bg-amber-500/20 font-semibold text-amber-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              财报报告口径 (含ARC预售)
            </button>
          </div>
        </div>

        <div className="h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="quarter" tick={{ fill: "#cbd5e1", fontSize: 11 }} />
              <YAxis
                yAxisId="left"
                tick={{ fill: "#94a3b8", fontSize: 10 }}
                tickFormatter={(v: number) => `$${v}M`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[25, 65]}
                tick={{ fill: "#94a3b8", fontSize: 10 }}
                tickFormatter={(v: number) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0d1421",
                  borderColor: "#334155",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                yAxisId="left"
                dataKey="reserveIncomeM"
                name="储备利息收入 ($M)"
                fill="#0284c7"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                yAxisId="left"
                dataKey="distributionCostsM"
                name="分销与交易成本 ($M)"
                fill="#f43f5e"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                yAxisId="left"
                dataKey="nonInterestM"
                name="非利息收入 ($M)"
                fill="#a855f7"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                yAxisId="left"
                dataKey="ebitdaM"
                name="Adj. EBITDA ($M)"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="rldcMarginPct"
                name="RLDC Margin (%)"
                stroke="#f59e0b"
                strokeWidth={2.2}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Coinbase Split Simulator + Second Curve KPIs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Coinbase Split Simulator */}
        <div className="terminal-card rounded-xl p-4 lg:col-span-6 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Coinbase 分润结构模拟器（决定利润率上限）
            </h3>
            <p className="text-[11px] text-slate-400">
              规则：Coinbase 平台内 USDC 收益 100% 归 Coinbase；外部流通部分 50/50 平分；Circle 自有平台 100% 留存
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Coinbase 平台内 USDC 占比</span>
                <span className="tabular-nums font-semibold text-rose-300">
                  {coinbaseOnPlatformPct}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={45}
                value={coinbaseOnPlatformPct}
                onChange={(e) => setCoinbaseOnPlatformPct(Number(e.target.value))}
                className="mt-1 h-1.5 w-full cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">Circle 自有平台 (On-Platform) 占比</span>
                <span className="tabular-nums font-semibold text-emerald-300">
                  {circleOnPlatformPct}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={45}
                value={circleOnPlatformPct}
                onChange={(e) => setCircleOnPlatformPct(Number(e.target.value))}
                className="mt-1 h-1.5 w-full cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-300">其他商业合作激励占比</span>
                <span className="tabular-nums font-semibold text-amber-300">
                  {otherPartnerPct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={25}
                value={otherPartnerPct}
                onChange={(e) => setOtherPartnerPct(Number(e.target.value))}
                className="mt-1 h-1.5 w-full cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs">
            <div>
              <div className="text-[10px] text-slate-400">外部 50/50 生态占比</div>
              <div className="tabular-nums font-semibold text-slate-200">
                {splitSim.offPlatformExternalPct.toFixed(0)}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">推导核心 RLDC Margin</div>
              <div className="tabular-nums font-bold text-cyan-300">
                {splitSim.impliedCoreRldcMarginPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Circle 年化净留存息差</div>
              <div className="tabular-nums font-semibold text-emerald-300">
                {fmtMillions(splitSim.circleCoreRldcM)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">Coinbase 年化分走</div>
              <div className="tabular-nums font-semibold text-rose-300">
                {fmtMillions(splitSim.coinbasePayoutM)}
              </div>
            </div>
          </div>
        </div>

        {/* Second Curve KPIs */}
        <div className="terminal-card rounded-xl p-4 lg:col-span-6">
          <h3 className="text-sm font-semibold text-white">
            第二曲线生态追踪（决定能否摆脱“利率周期股”折价）
          </h3>
          <p className="mb-3 text-[11px] text-slate-400">
            汇总最新 Q3 2026 官方披露 KPI 与 DefiLlama 实时链上追踪数据
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <div className="text-[11px] text-purple-300">
                CPN (Circle Payments Network)
              </div>
              <div className="mt-1 tabular-nums text-xl font-bold text-white">
                ${q3.cpnTpvB.toFixed(1)}B{" "}
                <span className="text-xs font-normal text-slate-400">年化TPV</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Q2 为 $15.0B，单季飙升 +175%；收购 Tazapay 扩张亚太/拉美清算。
              </p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <div className="text-[11px] text-cyan-300">
                USYC 代币化货币市场基金
              </div>
              <div className="mt-1 tabular-nums text-xl font-bold text-white">
                ${q3.usycB.toFixed(1)}B{" "}
                <span className="text-xs font-normal text-emerald-300">+230% YoY</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                机构现金生息工具，提高自有平台留存并增强机构黏性。
              </p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
              <div className="text-[11px] text-sky-300">
                Meaningful Wallets (&gt;$10 USDC)
              </div>
              <div className="mt-1 tabular-nums text-xl font-bold text-white">
                {q3.meaningfulWalletsM.toFixed(1)}M{" "}
                <span className="text-xs font-normal text-emerald-300">+16% YoY</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Q3 链上总结算额达 $13.9T，一级市场铸造/赎回达 $208B 纪录。
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenArcTab}
              className="group rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-left transition hover:border-purple-500/40 hover:bg-slate-900/90"
            >
              <div className="flex items-center justify-between text-[11px] text-emerald-300">
                <span>Arc L1 主网 & EURC 欧元币</span>
                <span className="text-[10px] text-purple-300 group-hover:underline">
                  Arc 链监测 →
                </span>
              </div>
              <div className="mt-1 tabular-nums text-xl font-bold text-white">
                {fmtBillions(arc?.stablecoins.usdB ?? stablecoins.usdc.arcChainB)}{" "}
                <span className="text-xs font-normal text-slate-400">
                  TVL ${arc ? arc.tvl.currentM.toFixed(0) : "--"}M (#{arc?.tvl.rank ?? "--"})
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                2026-09-16 主网上线，BlackRock/DTCC/Visa/Mastercard 为验证节点 · EURC €{q3.eurcM}M。
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
