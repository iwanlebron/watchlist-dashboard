"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EChartBox } from "@circle/components/charts/EChartBox";
import { fmtBillions, fmtSignedPct } from "@circle/lib/format";
import type {
  ArcChainDataResponse,
  StablecoinDataResponse,
} from "@circle/types/crcl";
import type { EChartsCoreOption } from "echarts";

interface OnchainMarketTabProps {
  stablecoins: StablecoinDataResponse;
  arc?: ArcChainDataResponse;
  onOpenArcTab?: () => void;
}

const CHAIN_COLORS = [
  "#22d3ee",
  "#38bdf8",
  "#818cf8",
  "#3b82f6",
  "#10b981",
  "#a855f7",
  "#f59e0b",
  "#ec4899",
  "#64748b",
  "#475569",
];

export function OnchainMarketTab({
  stablecoins,
  arc,
  onOpenArcTab,
}: OnchainMarketTabProps) {
  const { usdc, peers, totalMarketB } = stablecoins;

  const chainTreemapOption = useMemo<EChartsCoreOption>(() => {
    return {
      backgroundColor: "transparent",
      tooltip: {
        backgroundColor: "rgba(13,20,33,0.95)",
        borderColor: "rgba(148,163,184,0.25)",
        textStyle: { color: "#e2e8f0", fontSize: 12 },
        formatter: (params: { name: string; value: number; data?: { sharePct?: number } }) =>
          `${params.name}<br/>流通量: <b>$${params.value.toFixed(2)}B</b> (${params.data?.sharePct ?? 0}%)`,
      },
      series: [
        {
          type: "treemap",
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          label: {
            show: true,
            formatter: (p: { name: string; value: number; data?: { sharePct?: number } }) =>
              `${p.name}\n$${p.value.toFixed(1)}B (${p.data?.sharePct ?? 0}%)`,
            color: "#f8fafc",
            fontSize: 11,
            fontWeight: 600,
          },
          itemStyle: {
            borderColor: "#080c14",
            borderWidth: 2,
            gapWidth: 2,
          },
          data: usdc.chains.map((c, idx) => ({
            name: c.chain,
            value: c.amountB,
            sharePct: c.sharePct,
            itemStyle: { color: CHAIN_COLORS[idx % CHAIN_COLORS.length] },
          })),
        },
      ],
    };
  }, [usdc.chains]);

  const recent90d = useMemo(
    () => usdc.history.slice(-90),
    [usdc.history]
  );

  return (
    <div className="space-y-5">
      {/* Top 4 KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="terminal-card rounded-xl p-4">
          <div className="text-xs text-slate-400">USDC 实时总流通量</div>
          <div className="mt-1 tabular-nums text-2xl font-bold text-cyan-300">
            {fmtBillions(usdc.currentB)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            全稳定币总市值 {fmtBillions(totalMarketB)}
          </div>
        </div>
        <div className="terminal-card rounded-xl p-4">
          <div className="text-xs text-slate-400">USDC 全球市占率</div>
          <div className="mt-1 tabular-nums text-2xl font-bold text-white">
            {usdc.sharePct.toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            7D 净变: {usdc.change7dB >= 0 ? "+" : ""}
            {usdc.change7dB.toFixed(2)}B ({fmtSignedPct(usdc.change7dPct, 2)})
          </div>
        </div>
        <div className="terminal-card rounded-xl p-4">
          <div className="text-xs text-slate-400">30D 净铸造 / 销毁</div>
          <div
            className={`mt-1 tabular-nums text-2xl font-bold ${
              usdc.change30dB >= 0 ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {usdc.change30dB >= 0 ? "+" : ""}
            {usdc.change30dB.toFixed(2)}B
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            30D 增速 {fmtSignedPct(usdc.change30dPct, 2)}
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenArcTab}
          className="terminal-card terminal-card-hover group rounded-xl p-4 text-left"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Arc L1 & EURC 生态</span>
            <span className="text-[10px] text-purple-300 group-hover:underline">
              深度监测 →
            </span>
          </div>
          <div className="mt-1 tabular-nums text-2xl font-bold text-purple-300">
            {fmtBillions(arc?.stablecoins.usdB ?? usdc.arcChainB)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            TVL ${arc ? arc.tvl.currentM.toFixed(0) : "--"}M (#{arc?.tvl.rank ?? "--"}) · EURC ${(stablecoins.eurcB * 1000).toFixed(0)}M
          </div>
        </button>
      </div>

      {/* Peers Share + Multi-chain Treemap */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="terminal-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white">
            主流稳定币市占率对比（DefiLlama 实时）
          </h3>
          <p className="mb-3 text-[11px] text-slate-400">
            跟踪 USDT 龙头与 PYUSD / RLUSD / USD1 / USDS 等新兴合规竞争者的挤压态势
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                  <th className="py-2 pr-2">稳定币</th>
                  <th className="py-2 px-2 text-right">流通量</th>
                  <th className="py-2 px-2 text-right">市占率</th>
                  <th className="py-2 px-2 text-right">7D 变化</th>
                  <th className="py-2 px-2 text-right">30D 变化</th>
                  <th className="py-2 pl-2 text-right">覆盖链</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 tabular-nums">
                {peers.map((p) => {
                  const isUsdc = p.symbol === "USDC";
                  return (
                    <tr
                      key={p.id}
                      className={
                        isUsdc
                          ? "bg-cyan-500/10 font-semibold"
                          : "hover:bg-slate-900/50"
                      }
                    >
                      <td className="py-2 pr-2">
                        <span className={isUsdc ? "text-cyan-300" : "text-white"}>
                          {p.symbol}
                        </span>
                        <span className="ml-1.5 text-[10px] text-slate-400">
                          {p.name}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-right text-slate-200">
                        {fmtBillions(p.circulatingB)}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-300">
                        {p.sharePct.toFixed(2)}%
                      </td>
                      <td
                        className={`py-2 px-2 text-right ${
                          p.change7dPct >= 0 ? "text-emerald-300" : "text-rose-300"
                        }`}
                      >
                        {fmtSignedPct(p.change7dPct, 2)}
                      </td>
                      <td
                        className={`py-2 px-2 text-right ${
                          p.change30dPct >= 0 ? "text-emerald-300" : "text-rose-300"
                        }`}
                      >
                        {fmtSignedPct(p.change30dPct, 2)}
                      </td>
                      <td className="py-2 pl-2 text-right text-slate-400">
                        {p.chainCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white">
            USDC 多链分布结构 Top 10
          </h3>
          <p className="mb-2 text-[11px] text-slate-400">
            关注 Solana / Hyperliquid / Base / Arc 等高周转与原生生态链的占比扩张
          </p>
          <EChartBox option={chainTreemapOption} height={310} />
        </div>
      </div>

      {/* 1Y Circulation + 90D Net Mint/Burn */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="terminal-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white">
            近 1 年 USDC 流通规模趋势
          </h3>
          <p className="mb-2 text-[11px] text-slate-400">
            决定 Circle 储备利息基本盘的核心总量曲线
          </p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={usdc.history}>
                <defs>
                  <linearGradient id="usdc1yGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: string) => v.slice(2, 7)}
                />
                <YAxis
                  domain={["auto", "auto"]}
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
                  formatter={(v) => [`$${Number(v).toFixed(2)}B`, "USDC流通量"]}
                />
                <Area
                  type="monotone"
                  dataKey="circulatingB"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fill="url(#usdc1yGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white">
            近 90 天日度净铸造 / 净销毁脉冲 ($B)
          </h3>
          <p className="mb-2 text-[11px] text-slate-400">
            绿色代表机构净申购铸造（资金流入），红色代表净赎回销毁
          </p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recent90d}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: number) => `${v.toFixed(1)}B`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0d1421",
                    borderColor: "#334155",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v) => [`${Number(v).toFixed(3)}B`, "日净变化"]}
                />
                <Bar dataKey="netMintB">
                  {recent90d.map((item, idx) => (
                    <Cell
                      key={idx}
                      fill={item.netMintB >= 0 ? "#10b981" : "#f43f5e"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
