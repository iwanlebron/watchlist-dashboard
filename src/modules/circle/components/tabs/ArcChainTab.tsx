"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Blocks,
  ExternalLink,
  Flame,
  Fuel,
  Layers,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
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
import { fmtBillions, fmtMillions, fmtSignedPct } from "@circle/lib/format";
import type {
  ArcChainDataResponse,
  StablecoinDataResponse,
} from "@circle/types/crcl";

interface ArcChainTabProps {
  arc: ArcChainDataResponse;
  stablecoins: StablecoinDataResponse;
  liveRrrPct: number;
}

type RangeOption = "30d" | "90d" | "all";
type StableChartMode = "total" | "flow";

const CATEGORY_BADGE_COLORS: Record<string, string> = {
  Derivatives: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  Lending: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  Dexs: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  "Risk Curators": "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  "Cross Chain Bridge": "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Bridge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Launchpad: "bg-pink-500/15 text-pink-300 border-pink-500/30",
};

const MILESTONES_B = [1, 2, 5, 10];

function sliceByRange<T>(items: T[], range: RangeOption): T[] {
  if (range === "30d") return items.slice(-30);
  if (range === "90d") return items.slice(-90);
  return items;
}

function fmtUsdCompactK(valueK: number): string {
  if (!Number.isFinite(valueK)) return "--";
  if (valueK >= 1000) return `$${(valueK / 1000).toFixed(2)}M`;
  return `$${valueK.toFixed(1)}K`;
}

export function ArcChainTab({
  arc,
  stablecoins,
  liveRrrPct,
}: ArcChainTabProps) {
  const [range, setRange] = useState<RangeOption>("90d");
  const [stableMode, setStableMode] = useState<StableChartMode>("total");

  const arcShareOfUsdcPct =
    stablecoins.usdc.currentB > 0
      ? (arc.stablecoins.usdB / stablecoins.usdc.currentB) * 100
      : 0;

  // CRCL fundamental linkage calculations
  const rrrRate = liveRrrPct / 100;
  const arcReserveRevM = arc.stablecoins.usdB * 1000 * rrrRate;
  const savedDistCostM = arcReserveRevM * 0.5;
  const per1bRldcM = 1000 * rrrRate * 0.5;
  const athDrawdownPct =
    arc.tvl.athM > 0
      ? ((arc.tvl.currentM - arc.tvl.athM) / arc.tvl.athM) * 100
      : 0;

  const stableSeries = useMemo(
    () => sliceByRange(arc.stablecoins.history, range),
    [arc.stablecoins.history, range]
  );
  const tvlSeries = useMemo(
    () => sliceByRange(arc.tvl.history, range),
    [arc.tvl.history, range]
  );
  const dexSeries = useMemo(
    () => sliceByRange(arc.dex.history, range),
    [arc.dex.history, range]
  );
  const feesSeries = useMemo(
    () => sliceByRange(arc.fees.history, range),
    [arc.fees.history, range]
  );

  // Progress bar across 0 -> 10B milestone (non-linear visual checkpoints at 25/50/75/100%)
  const milestoneProgressPct = useMemo(() => {
    const v = arc.stablecoins.usdB;
    if (v <= 0) return 0;
    if (v <= 1) return (v / 1) * 25;
    if (v <= 2) return 25 + ((v - 1) / 1) * 25;
    if (v <= 5) return 50 + ((v - 2) / 3) * 25;
    return Math.min(100, 75 + ((v - 5) / 5) * 25);
  }, [arc.stablecoins.usdB]);

  return (
    <div className="space-y-5">
      {/* Mainnet Live Pulse Bar */}
      <div className="terminal-card rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/35 bg-purple-500/15 px-2.5 py-1 text-xs font-semibold text-purple-200">
              <span
                className={`h-2 w-2 rounded-full ${
                  arc.rpc.status === "live"
                    ? "animate-pulse bg-emerald-400"
                    : "bg-amber-400"
                }`}
              />
              Arc L1 Mainnet
            </span>
            <span className="rounded-md border border-slate-800 bg-slate-900/70 px-2 py-0.5 text-[11px] text-slate-300">
              Chain ID <span className="font-mono text-white">{arc.rpc.chainId}</span>
            </span>
            <span className="rounded-md border border-slate-800 bg-slate-900/70 px-2 py-0.5 text-[11px] text-cyan-300">
              Native Gas: USDC
            </span>
            <span className="hidden rounded-md border border-slate-800 bg-slate-900/70 px-2 py-0.5 text-[11px] text-slate-400 sm:inline">
              Malachite BFT · 上线于 {arc.launchDate}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="inline-flex items-center gap-1.5 text-slate-300 tabular-nums">
              <Blocks className="h-3.5 w-3.5 text-cyan-400" />
              <span className="text-slate-400">区块</span>
              <span className="font-mono font-semibold text-white">
                {arc.rpc.blockNumber > 0
                  ? `#${arc.rpc.blockNumber.toLocaleString("en-US")}`
                  : "--"}
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-slate-300 tabular-nums">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-slate-400">出块</span>
              <span className="font-semibold text-emerald-300">
                {arc.rpc.avgBlockTimeSec.toFixed(2)}s
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-slate-300 tabular-nums">
              <Fuel className="h-3.5 w-3.5 text-amber-400" />
              <span className="text-slate-400">转账费</span>
              <span className="font-semibold text-amber-200">
                ~${arc.rpc.transferGasUsd.toFixed(4)}
              </span>
            </div>
            <a
              href="https://explorer.arc.io"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-200"
            >
              explorer.arc.io
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Arc 链上稳定币总沉淀</span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
              {arc.stablecoins.nativeMintedPct.toFixed(0)}% 原生铸造
            </span>
          </div>
          <div className="mt-1.5 tabular-nums text-2xl font-bold text-purple-300">
            {fmtBillions(arc.stablecoins.totalB, 2)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums">
            <span
              className={
                arc.stablecoins.change7dM >= 0
                  ? "text-rose-300"
                  : "text-emerald-300"
              }
            >
              7D {arc.stablecoins.change7dM >= 0 ? "+" : ""}
              ${arc.stablecoins.change7dM.toFixed(1)}M (
              {fmtSignedPct(arc.stablecoins.change7dPct, 1)})
            </span>
            <span className="text-slate-400">
              占 USDC {arcShareOfUsdcPct.toFixed(2)}%
            </span>
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Arc DeFi TVL</span>
            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300 tabular-nums">
              全网 #{arc.tvl.rank ?? "--"} / {arc.tvl.totalChains}
            </span>
          </div>
          <div className="mt-1.5 tabular-nums text-2xl font-bold text-cyan-300">
            {fmtMillions(arc.tvl.currentM, 1)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums">
            <span
              className={
                arc.tvl.change30dPct >= 0 ? "text-rose-300" : "text-emerald-300"
              }
            >
              30D {fmtSignedPct(arc.tvl.change30dPct, 1)}
            </span>
            <span className="text-slate-400">
              ATH {fmtMillions(arc.tvl.athM, 0)} ({athDrawdownPct.toFixed(1)}%)
            </span>
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Arc DEX 成交量 (30D)</span>
            <span className="text-[10px] text-slate-500">
              {arc.dex.protocolCount} 个 DEX
            </span>
          </div>
          <div className="mt-1.5 tabular-nums text-2xl font-bold text-sky-300">
            {fmtMillions(arc.dex.volume30dM, 1)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums">
            <span className="text-slate-300">
              24H {fmtMillions(arc.dex.volume24hM, 2)}
            </span>
            <span
              className={
                arc.dex.change7dPct >= 0 ? "text-rose-300" : "text-emerald-300"
              }
            >
              7D 环比 {fmtSignedPct(arc.dex.change7dPct, 1)}
            </span>
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>生态协议费用 (30D)</span>
            <span className="text-[10px] text-slate-500">
              {arc.fees.protocolCount} 个协议
            </span>
          </div>
          <div className="mt-1.5 tabular-nums text-2xl font-bold text-emerald-300">
            {fmtUsdCompactK(arc.fees.fees30dK)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums">
            <span className="text-slate-300">
              年化 {fmtMillions(arc.fees.annualizedFeesM, 1)}
            </span>
            <span className="text-slate-400">
              协议收入 {fmtUsdCompactK(arc.fees.revenue30dK)}
            </span>
          </div>
        </div>
      </div>

      {/* CRCL Valuation & RLDC Margin Transmission Banner */}
      <div className="terminal-card rounded-xl border border-purple-500/25 bg-gradient-to-r from-purple-950/30 via-slate-900/80 to-cyan-950/25 p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-200">
              <Sparkles className="h-3.5 w-3.5 text-purple-400" />
              CRCL 投研传导：Arc 自有生态对核心 RLDC 的边际贡献测算
            </div>
            <p className="text-[11px] text-slate-400">
              Arc 链上原生 USDC 沉淀可绕开外部渠道 50% 分成，按当前拟合储备收益率{" "}
              <span className="font-semibold text-cyan-300 tabular-nums">
                RRR {liveRrrPct.toFixed(2)}%
              </span>{" "}
              测算，每新增 $1B Arc 自有沉淀可额外留存约{" "}
              <span className="font-semibold text-emerald-300 tabular-nums">
                ${per1bRldcM.toFixed(1)}M/年
              </span>{" "}
              高毛利核心 RLDC。
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-5 shrink-0">
            <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 px-3 py-2">
              <div className="text-[10px] text-slate-400">Arc USDC 年化毛息</div>
              <div className="mt-0.5 tabular-nums text-base font-bold text-white">
                ${arcReserveRevM.toFixed(1)}M
              </div>
            </div>
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/25 px-3 py-2">
              <div className="text-[10px] text-emerald-300">免分成增量 RLDC</div>
              <div className="mt-0.5 tabular-nums text-base font-bold text-emerald-300">
                +${savedDistCostM.toFixed(1)}M/年
              </div>
            </div>
            <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 px-3 py-2">
              <div className="text-[10px] text-slate-400">30D 稳定币净增</div>
              <div
                className={`mt-0.5 tabular-nums text-base font-bold ${
                  arc.stablecoins.change30dM >= 0
                    ? "text-rose-300"
                    : "text-emerald-300"
                }`}
              >
                {arc.stablecoins.change30dM >= 0 ? "+" : ""}
                ${arc.stablecoins.change30dM.toFixed(0)}M
              </div>
            </div>
          </div>
        </div>

        {/* USDC Scale Milestone Progress */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">
              Arc 原生 USDC 规模里程碑进度（当前{" "}
              <span className="font-semibold text-purple-200 tabular-nums">
                {fmtBillions(arc.stablecoins.usdB, 2)}
              </span>
              ）
            </span>
            <span className="text-[10px] text-slate-400">
              $1B 冷启动 → $2B 机构起量 → $5B 规模临界 → $10B 第二曲线质变
            </span>
          </div>
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-500 via-cyan-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${milestoneProgressPct}%` }}
            />
          </div>
          <div className="mt-1.5 grid grid-cols-4 text-[10px] tabular-nums">
            {MILESTONES_B.map((m) => {
              const reached = arc.stablecoins.usdB >= m;
              return (
                <div
                  key={m}
                  className={`flex items-center gap-1 ${
                    reached ? "font-semibold text-emerald-300" : "text-slate-500"
                  }`}
                >
                  <span>{reached ? "✓" : "○"}</span>
                  <span>${m}B</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Range Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />
          链上核心增长曲线（DefiLlama 实时历史）
        </div>
        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900/70 p-0.5 text-[11px]">
          {(
            [
              { key: "30d", label: "近 30 天" },
              { key: "90d", label: "近 90 天" },
              { key: "all", label: "全部历史" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRange(opt.key)}
              className={`rounded-md px-2.5 py-1 transition ${
                range === opt.key
                  ? "bg-cyan-500/20 font-semibold text-cyan-200"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Row 1 Charts: Stablecoin Growth / Net Flow + DeFi TVL */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="terminal-card rounded-xl p-4">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Arc 链上稳定币沉淀趋势
              </h3>
              <p className="text-[11px] text-slate-400">
                {stableMode === "total"
                  ? "跟踪主网上线以来原生稳定币总量 ($B) 扩张斜率"
                  : "绿色代表日净流入铸造 ($M)，红色代表日净流出赎回"}
              </p>
            </div>
            <div className="inline-flex shrink-0 rounded-md border border-slate-800 bg-slate-900/80 p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setStableMode("total")}
                className={`rounded px-2 py-0.5 transition ${
                  stableMode === "total"
                    ? "bg-purple-500/25 font-semibold text-purple-200"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                总量
              </button>
              <button
                type="button"
                onClick={() => setStableMode("flow")}
                className={`rounded px-2 py-0.5 transition ${
                  stableMode === "flow"
                    ? "bg-purple-500/25 font-semibold text-purple-200"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                净流入
              </button>
            </div>
          </div>

          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {stableMode === "total" ? (
                <AreaChart data={stableSeries}>
                  <defs>
                    <linearGradient id="arcStableGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#a855f7" stopOpacity={0.02} />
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
                    domain={["auto", "auto"]}
                    tick={{ fill: "#94a3b8", fontSize: 10 }}
                    tickFormatter={(v: number) => `$${v.toFixed(1)}B`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0d1421",
                      borderColor: "#334155",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(v) => [`$${Number(v).toFixed(3)}B`, "Arc 稳定币总量"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="totalB"
                    stroke="#a855f7"
                    strokeWidth={2}
                    fill="url(#arcStableGrad)"
                  />
                </AreaChart>
              ) : (
                <BarChart data={stableSeries}>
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
                    tick={{ fill: "#94a3b8", fontSize: 10 }}
                    tickFormatter={(v: number) => `$${v.toFixed(0)}M`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0d1421",
                      borderColor: "#334155",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(v) => [
                      `${Number(v) >= 0 ? "+" : ""}$${Number(v).toFixed(1)}M`,
                      "日度净变化",
                    ]}
                  />
                  <Bar dataKey="netFlowM">
                    {stableSeries.map((item, idx) => (
                      <Cell
                        key={idx}
                        fill={item.netFlowM >= 0 ? "#f43f5e" : "#10b981"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white">
            Arc DeFi TVL 锁仓趋势 ($M)
          </h3>
          <p className="mb-2 text-[11px] text-slate-400">
            反映 Morpho / Aave V4 / Extended Perps / Uniswap 等 DeFi 协议真实资金沉淀
          </p>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tvlSeries}>
                <defs>
                  <linearGradient id="arcTvlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.38} />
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
                  domain={["auto", "auto"]}
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: number) => `$${v.toFixed(0)}M`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0d1421",
                    borderColor: "#334155",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v) => [`$${Number(v).toFixed(1)}M`, "Arc DeFi TVL"]}
                />
                <Area
                  type="monotone"
                  dataKey="tvlM"
                  stroke="#22d3ee"
                  strokeWidth={2}
                  fill="url(#arcTvlGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2 Charts: Daily DEX Volume + Daily Ecosystem Fees */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="terminal-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white">
            Arc 日度 DEX 交易量 ($M)
          </h3>
          <p className="mb-2 text-[11px] text-slate-400">
            监测链上资金周转与 StableFX / DEX 换手活跃度（近 1 年累计{" "}
            {fmtBillions(arc.dex.volume1yM / 1000, 2)}）
          </p>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dexSeries}>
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
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: number) => `$${v.toFixed(0)}M`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0d1421",
                    borderColor: "#334155",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v) => [`$${Number(v).toFixed(2)}M`, "DEX 成交额"]}
                />
                <Bar dataKey="volumeM" fill="#38bdf8" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="terminal-card rounded-xl p-4">
          <h3 className="text-sm font-semibold text-white">
            Arc 生态日度协议费用 ($K)
          </h3>
          <p className="mb-2 text-[11px] text-slate-400">
            衡量链上真实付费意愿与 DeFi 造血能力（近 1 年累计{" "}
            {fmtMillions(arc.fees.fees1yM, 2)}）
          </p>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={feesSeries}>
                <defs>
                  <linearGradient id="arcFeesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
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
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: number) => `$${v.toFixed(0)}K`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0d1421",
                    borderColor: "#334155",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v) => [`$${Number(v).toFixed(1)}K`, "日度生态费用"]}
                />
                <Area
                  type="monotone"
                  dataKey="feesK"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#arcFeesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Ecosystem Breakdown: Left (Stablecoins + Top DEXs), Right (Top 10 Protocols by 30D Fees) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left 5 cols */}
        <div className="space-y-5 lg:col-span-5">
          {/* Stablecoin Composition */}
          <div className="terminal-card rounded-xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                <ShieldCheck className="h-4 w-4 text-purple-400" />
                Arc 链上稳定币币种结构
              </h3>
              <span className="text-[11px] text-emerald-300">
                原生铸造 {arc.stablecoins.nativeMintedPct.toFixed(1)}%
              </span>
            </div>
            <div className="space-y-2.5">
              {arc.stablecoins.breakdown.map((b) => (
                <div
                  key={b.symbol}
                  className="rounded-lg border border-slate-800/80 bg-slate-900/50 p-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-white">{b.symbol}</span>
                      <span className="ml-1.5 text-[11px] text-slate-400">
                        {b.label}
                      </span>
                    </div>
                    <div className="tabular-nums text-right">
                      <span className="font-semibold text-slate-100">
                        {b.amountM >= 1000
                          ? `$${(b.amountM / 1000).toFixed(2)}B`
                          : `$${b.amountM.toFixed(2)}M`}
                      </span>
                      <span
                        className={`ml-2 text-[11px] ${
                          b.change7dPct >= 0
                            ? "text-rose-300"
                            : "text-emerald-300"
                        }`}
                      >
                        7D {fmtSignedPct(b.change7dPct, 1)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-purple-400"
                      style={{ width: `${Math.max(2, b.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top DEX Protocols */}
          <div className="terminal-card rounded-xl p-4">
            <h3 className="mb-1 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
              <Flame className="h-4 w-4 text-sky-400" />
              Arc Top DEX 交易量排行
            </h3>
            <p className="mb-3 text-[11px] text-slate-400">
              按近 30 天成交量排序（Uniswap V3/V4 与 Aero 为主力流动性池）
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                    <th className="py-1.5 pr-2">DEX 协议</th>
                    <th className="py-1.5 px-2 text-right">24H</th>
                    <th className="py-1.5 px-2 text-right">7D</th>
                    <th className="py-1.5 px-2 text-right">30D</th>
                    <th className="py-1.5 pl-2 text-right">份额</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 tabular-nums">
                  {arc.dex.topProtocols.slice(0, 6).map((p) => (
                    <tr key={p.name} className="hover:bg-slate-900/50">
                      <td className="py-2 pr-2 font-medium text-slate-200">
                        {p.name}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-300">
                        ${p.volume24hM.toFixed(2)}M
                      </td>
                      <td className="py-2 px-2 text-right text-slate-300">
                        ${p.volume7dM.toFixed(1)}M
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-sky-300">
                        ${p.volume30dM.toFixed(1)}M
                      </td>
                      <td className="py-2 pl-2 text-right text-slate-400">
                        {p.share30dPct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right 7 cols: Top 10 Protocols by 30D Fees + Category Breakdown */}
        <div className="terminal-card rounded-xl p-4 lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                <Layers className="h-4 w-4 text-emerald-400" />
                Arc 生态 Top 10 活跃协议（按 30D 费用收入）
              </h3>
              <p className="text-[11px] text-slate-400">
                跟踪衍生品、借贷、DEX 与机构 Risk Curators 在 Arc 主网上的真实商业变现
              </p>
            </div>
          </div>

          {/* Category Pills */}
          {arc.fees.categories.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {arc.fees.categories.map((c) => (
                <span
                  key={c.category}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                    CATEGORY_BADGE_COLORS[c.category] ??
                    "border-slate-700 bg-slate-800/70 text-slate-300"
                  }`}
                >
                  <span>{c.category}</span>
                  <span className="tabular-nums opacity-85">
                    {c.sharePct.toFixed(1)}%
                  </span>
                </span>
              ))}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                  <th className="py-2 pr-2">协议</th>
                  <th className="py-2 px-2">赛道</th>
                  <th className="py-2 px-2 text-right">24H 费用</th>
                  <th className="py-2 px-2 text-right">7D 费用</th>
                  <th className="py-2 px-2 text-right">30D 费用</th>
                  <th className="py-2 pl-2 text-right">占比</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 tabular-nums">
                {arc.fees.topProtocols.map((p) => (
                  <tr key={p.name} className="hover:bg-slate-900/50">
                    <td className="py-2.5 pr-2 font-medium text-white">
                      {p.name}
                    </td>
                    <td className="py-2.5 px-2">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] ${
                          CATEGORY_BADGE_COLORS[p.category] ??
                          "border-slate-700 bg-slate-800/70 text-slate-300"
                        }`}
                      >
                        {p.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-300">
                      {fmtUsdCompactK(p.fees24hK)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-300">
                      {fmtUsdCompactK(p.fees7dK)}
                    </td>
                    <td className="py-2.5 px-2 text-right font-semibold text-emerald-300">
                      {fmtUsdCompactK(p.fees30dK)}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-slate-800 sm:block">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${Math.min(100, p.share30dPct * 2.2)}%` }}
                          />
                        </div>
                        <span className="w-10 text-slate-400">
                          {p.share30dPct.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Footer Note */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-[11px] text-slate-400">
        Arc L1 监测说明：链上 TVL、稳定币沉淀、DEX 成交量与生态协议费用来自 DefiLlama 实时 API；区块高度、出块时间与 USDC 原生 Gas 来自 Arc Mainnet 官方 RPC（Chain ID 5042）。验证节点包含 BlackRock、DTCC、Visa、Mastercard 等传统金融机构，原生铸造模式无跨链桥封装风险。
      </div>
    </div>
  );
}
