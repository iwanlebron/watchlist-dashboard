"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DEFAULT_SOFR_TO_RRR_SPREAD_BPS, HISTORICAL_QUARTERS } from "@circle/data/crcl-baseline";
import { fmtBillions, fmtMillions, fmtSignedPct, fmtUsd } from "@circle/lib/format";
import { calculateNowcast, calculateValuation } from "@circle/lib/valuation";
import type {
  RatesDataResponse,
  StablecoinDataResponse,
  ValuationInputs,
} from "@circle/types/crcl";

interface NowcastRatesTabProps {
  stablecoins: StablecoinDataResponse;
  rates: RatesDataResponse;
  inputs: ValuationInputs;
  currentPrice: number;
}

export function NowcastRatesTab({
  stablecoins,
  rates,
  inputs,
  currentPrice,
}: NowcastRatesTabProps) {
  const [spreadBps, setSpreadBps] = useState(DEFAULT_SOFR_TO_RRR_SPREAD_BPS);

  const nowcast = useMemo(
    () =>
      calculateNowcast(
        stablecoins.usdc.qtdAvgB,
        rates.sofr.latest,
        spreadBps,
        inputs.coreRldcMarginPct,
        inputs.recurringNonInterestM / 4
      ),
    [
      stablecoins.usdc.qtdAvgB,
      rates.sofr.latest,
      spreadBps,
      inputs.coreRldcMarginPct,
      inputs.recurringNonInterestM,
    ]
  );

  // QTD daily series (last 65 days slice covering current quarter)
  const qtdSeries = useMemo(() => {
    const now = new Date();
    const qStartMonth = Math.floor(now.getUTCMonth() / 3) * 3;
    const qStartStr = new Date(
      Date.UTC(now.getUTCFullYear(), qStartMonth, 1)
    )
      .toISOString()
      .slice(0, 10);
    const pts = stablecoins.usdc.history.filter((p) => p.date >= qStartStr);
    return pts.length > 0 ? pts : stablecoins.usdc.history.slice(-45);
  }, [stablecoins.usdc.history]);

  // Rate shock table: -100 to +50 bps vs current RRR
  const rateShocks = useMemo(() => {
    const deltas = [-100, -50, -25, 0, 25, 50];
    const baseRrr = nowcast.fittedRrrPct;
    return deltas.map((bps) => {
      const nextRrr = Math.max(0.25, baseRrr + bps / 100);
      const val = calculateValuation(
        { ...inputs, usdcAvgB: stablecoins.usdc.qtdAvgB, rrrPct: nextRrr },
        currentPrice
      );
      return {
        bps,
        rrrPct: nextRrr,
        reserveB: val.annualReserveIncomeM / 1000,
        rldcM: val.annualForwardRldcM,
        ebitdaM: val.annualRecurringEbitdaM,
        fairValue: val.fairValue,
        vsCurrentPct:
          currentPrice > 0
            ? ((val.fairValue - currentPrice) / currentPrice) * 100
            : 0,
      };
    });
  }, [nowcast.fittedRrrPct, inputs, stablecoins.usdc.qtdAvgB, currentPrice]);

  const q3 = HISTORICAL_QUARTERS[HISTORICAL_QUARTERS.length - 1];

  return (
    <div className="space-y-5">
      {/* Top 4 Live Nowcasting KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="terminal-card rounded-xl p-4">
          <div className="text-xs text-slate-400">
            {nowcast.quarterLabel} 日均 USDC 流通量 (QTD)
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="tabular-nums text-2xl font-bold text-cyan-300">
              {fmtBillions(nowcast.qtdAvgUsdcB)}
            </span>
            <span
              className={`tabular-nums text-xs font-semibold ${
                nowcast.vsQ3UsdcDeltaPct >= 0
                  ? "text-emerald-300"
                  : "text-rose-300"
              }`}
            >
              较 Q3 {fmtSignedPct(nowcast.vsQ3UsdcDeltaPct, 2)}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Q3 财报日均: ${q3.avgUsdcB.toFixed(1)}B · 现时链上:{" "}
            {fmtBillions(stablecoins.usdc.currentB)}
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">SOFR 实时 & 拟合 RRR</span>
            <span className="tabular-nums text-[10px] text-slate-500">
              {rates.sofr.date}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold text-amber-300">
              {nowcast.fittedRrrPct.toFixed(2)}%
            </span>
            <span className="tabular-nums text-xs text-slate-400">
              (SOFR {rates.sofr.latest.toFixed(2)}% - {spreadBps} bps)
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px]">
            <span className="text-slate-400">利差微调:</span>
            <input
              type="range"
              min={15}
              max={80}
              step={1}
              value={spreadBps}
              onChange={(e) => setSpreadBps(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer"
            />
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <div className="text-xs text-slate-400">
            {nowcast.quarterLabel} 预估 Reserve Income
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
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
          <div className="mt-1 text-[11px] text-slate-400">
            Q3 实报 $658M · 折合年化 Run-Rate{" "}
            {fmtBillions(nowcast.annualizedReserveIncomeB)}
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <div className="text-xs text-slate-400">
            {nowcast.quarterLabel} 预估经常性 EBITDA
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="tabular-nums text-2xl font-bold text-emerald-300">
              {fmtMillions(nowcast.projectedRecurringEbitdaM)}
            </span>
            <span className="tabular-nums text-xs text-slate-300">
              RLDC {fmtMillions(nowcast.projectedCoreRldcM)}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            已按剔除一次性代币收入口径测算（Q3 同口径 $135M）
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* QTD USDC Circulation Chart */}
        <div className="terminal-card rounded-xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">
                本季迄今 USDC 日度流通量 vs 季均锚定线
              </h3>
              <p className="text-[11px] text-slate-400">
                Circle 储备收益由日均余额决定，蓝色虚线为本季日均线（{fmtBillions(nowcast.qtdAvgUsdcB)}）
              </p>
            </div>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={qtdSeries}>
                <defs>
                  <linearGradient id="usdcQtdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.1)"
                />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  domain={["dataMin - 1", "dataMax + 1"]}
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: number) => `$${v.toFixed(0)}B`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0d1421",
                    borderColor: "#334155",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(value) => [`$${Number(value).toFixed(2)}B`, "USDC 流通量"]}
                />
                <ReferenceLine
                  y={nowcast.qtdAvgUsdcB}
                  stroke="#38bdf8"
                  strokeDasharray="4 4"
                  label={{
                    value: `QTD均值 $${nowcast.qtdAvgUsdcB.toFixed(2)}B`,
                    fill: "#38bdf8",
                    fontSize: 10,
                    position: "insideTopRight",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="circulatingB"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  fill="url(#usdcQtdGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* FRED Rates Chart */}
        <div className="terminal-card rounded-xl p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                美联储基准利率走廊（SOFR / EFFR / 3M T-Bill）
              </h3>
              <p className="text-[11px] text-slate-400">
                实时拉取 FRED 官方日度数据 · 当前 3M 美债 {rates.dgs3mo.latest.toFixed(2)}% · EFFR {rates.effr.latest.toFixed(2)}%
              </p>
            </div>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rates.history}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.1)"
                />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: number) => `${v.toFixed(2)}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0d1421",
                    borderColor: "#334155",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="dgs3mo"
                  name="3M 美债 (DGS3MO)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="sofr"
                  name="SOFR"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="effr"
                  name="EFFR"
                  stroke="#a855f7"
                  strokeWidth={1.6}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Rate Shock Stress Table */}
      <div className="terminal-card rounded-xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              降息 / 加息冲击测算表（锁定 QTD 日均 USDC {fmtBillions(stablecoins.usdc.qtdAvgB)}）
            </h3>
            <p className="text-[11px] text-slate-400">
              量化美联储利率变动对 CRCL 年化储备收入、Forward RLDC、经常性 EBITDA 与公允股价的传导弹性
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="py-2 pr-3">利率情景</th>
                <th className="py-2 px-3 text-right">假设 RRR</th>
                <th className="py-2 px-3 text-right">年化储备总收入</th>
                <th className="py-2 px-3 text-right">Forward RLDC</th>
                <th className="py-2 px-3 text-right">经常性 Adj. EBITDA</th>
                <th className="py-2 px-3 text-right">模型公允股价</th>
                <th className="py-2 pl-3 text-right">相对现价空间</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 tabular-nums">
              {rateShocks.map((row) => {
                const isBase = row.bps === 0;
                return (
                  <tr
                    key={row.bps}
                    className={
                      isBase ? "bg-cyan-500/10 font-semibold" : "hover:bg-slate-900/50"
                    }
                  >
                    <td className="py-2.5 pr-3 text-slate-200">
                      {row.bps === 0
                        ? "当前即时利率基准 (0 bps)"
                        : `${row.bps > 0 ? "+" : ""}${row.bps} bps`}
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-300">
                      {row.rrrPct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200">
                      {fmtBillions(row.reserveB)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-200">
                      {fmtMillions(row.rldcM)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-300">
                      {fmtMillions(row.ebitdaM)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-white">
                      {fmtUsd(row.fairValue)}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right ${
                        row.vsCurrentPct >= 0
                          ? "text-emerald-300"
                          : "text-rose-300"
                      }`}
                    >
                      {fmtSignedPct(row.vsCurrentPct, 1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
