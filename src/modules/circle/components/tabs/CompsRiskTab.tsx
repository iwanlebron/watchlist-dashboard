"use client";

import { AlertOctagon, CheckCircle2, Info } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CATALYSTS_AND_RISKS, PEER_METADATA } from "@circle/data/crcl-baseline";
import { fmtSignedPct, fmtUsd } from "@circle/lib/format";
import type { MarketDataResponse } from "@circle/types/crcl";

interface CompsRiskTabProps {
  market: MarketDataResponse;
}

export function CompsRiskTab({ market }: CompsRiskTabProps) {
  const { quote, peers, crclCoinRatio, history } = market;

  const crclFirst = history[Math.max(0, history.length - 63)]?.close ?? quote.price;
  const crcl3mPct = crclFirst > 0 ? ((quote.price - crclFirst) / crclFirst) * 100 : 0;
  const crclRange = Math.max(0.01, quote.fiftyTwoWeekHigh - quote.fiftyTwoWeekLow);
  const crcl52Pos = Math.max(
    0,
    Math.min(100, ((quote.price - quote.fiftyTwoWeekLow) / crclRange) * 100)
  );

  const crclRow = {
    ...PEER_METADATA.CRCL,
    price: quote.price,
    changePct: quote.changePct,
    return3mPct: Number(crcl3mPct.toFixed(2)),
    fiftyTwoWeekLow: quote.fiftyTwoWeekLow,
    fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh,
    week52PositionPct: Number(crcl52Pos.toFixed(1)),
  };

  const allRows = [crclRow, ...peers];

  return (
    <div className="space-y-5">
      {/* Comps Table */}
      <div className="terminal-card rounded-xl p-4">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-white">
            跨板块可比公司实时估值与走势对标（Yahoo Finance 实时）
          </h3>
          <p className="text-[11px] text-slate-400">
            CRCL 横跨「加密分销盟友」「利差金融平台」「支付清算网络」三大估值锚，不可单一套用 SaaS 倍数
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="py-2 pr-3">标的</th>
                <th className="py-2 px-2">估值锚分类</th>
                <th className="py-2 px-2 text-right">实时股价</th>
                <th className="py-2 px-2 text-right">今日涨跌</th>
                <th className="py-2 px-2 text-right">近3月表现</th>
                <th className="py-2 px-3">52周区间位置</th>
                <th className="py-2 px-2">参考 EV/EBITDA</th>
                <th className="py-2 pl-2">对标逻辑</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {allRows.map((row) => {
                const isCrcl = row.symbol === "CRCL";
                return (
                  <tr
                    key={row.symbol}
                    className={
                      isCrcl
                        ? "bg-cyan-500/10 font-medium"
                        : "hover:bg-slate-900/50"
                    }
                  >
                    <td className="py-2.5 pr-3">
                      <div className={isCrcl ? "font-bold text-cyan-300" : "font-semibold text-white"}>
                        {row.symbol}
                      </div>
                      <div className="text-[10px] text-slate-400">{row.name}</div>
                    </td>
                    <td className="py-2.5 px-2">
                      <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {row.categoryLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums font-semibold text-white">
                      {fmtUsd(row.price)}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right tabular-nums ${
                        row.changePct >= 0 ? "text-rose-300" : "text-emerald-300"
                      }`}
                    >
                      {fmtSignedPct(row.changePct)}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right tabular-nums ${
                        row.return3mPct >= 0 ? "text-rose-300" : "text-emerald-300"
                      }`}
                    >
                      {fmtSignedPct(row.return3mPct, 1)}
                    </td>
                    <td className="py-2.5 px-3 min-w-[130px]">
                      <div className="flex justify-between text-[10px] tabular-nums text-slate-400">
                        <span>{fmtUsd(row.fiftyTwoWeekLow, 0)}</span>
                        <span>{row.week52PositionPct.toFixed(0)}%</span>
                        <span>{fmtUsd(row.fiftyTwoWeekHigh, 0)}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${
                            isCrcl ? "bg-cyan-400" : "bg-slate-400"
                          }`}
                          style={{ width: `${row.week52PositionPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-[11px] text-amber-300">
                      {row.forwardEvEbitdaRef}
                    </td>
                    <td className="py-2.5 pl-2 max-w-[260px] text-[11px] text-slate-400">
                      {row.rationale}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* CRCL vs COIN Chart + Catalysts & Risks */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="terminal-card rounded-xl p-4 lg:col-span-5">
          <h3 className="text-sm font-semibold text-white">
            CRCL vs COIN 近3个月归一化强弱对比（起点=100）
          </h3>
          <p className="mb-2 text-[11px] text-slate-400">
            二者共享 USDC 利润池：当 CRCL 相对 COIN 显著超跌时，常反映市场对其纯利率依赖的过度悲观
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={crclCoinRatio}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tick={{ fill: "#94a3b8", fontSize: 10 }}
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
                <Line
                  type="monotone"
                  dataKey="crclNorm"
                  name="CRCL (起点=100)"
                  stroke="#22d3ee"
                  strokeWidth={2.2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="coinNorm"
                  name="COIN (起点=100)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Catalysts & Risks */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
          <div className="terminal-card rounded-xl p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              核心上行催化剂跟踪
            </h3>
            <div className="space-y-2.5">
              {CATALYSTS_AND_RISKS.catalysts.map((c) => (
                <div
                  key={c.title}
                  className="rounded-lg border border-emerald-500/20 bg-emerald-950/15 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      {c.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-emerald-300">
                      {c.horizon}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {c.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="terminal-card rounded-xl p-4">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-rose-300">
              <AlertOctagon className="h-4 w-4" />
              核心风险与逻辑证伪条件
            </h3>
            <div className="space-y-2.5">
              {CATALYSTS_AND_RISKS.risks.map((r) => (
                <div
                  key={r.title}
                  className="rounded-lg border border-rose-500/20 bg-rose-950/15 p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      {r.title}
                    </span>
                    <span className="shrink-0 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-300">
                      风险: {r.severity}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-amber-300">
                    预警线：{r.trigger}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {r.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-[11px] text-slate-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        <div>
          数据与模型声明：股价与K线来自 Yahoo Finance，链上稳定币与 Arc L1 生态数据来自 DefiLlama 与 Arc Mainnet RPC，美元利率来自美联储 FRED，财报基线锚定 Circle (NYSE: CRCL) 截至 Q3 2026 官方披露。所有估值区间与买卖点位均由公开数据与交互参数量化推演生成，仅供研究与跟踪参考，不构成任何投资建议。
        </div>
      </div>
    </div>
  );
}
