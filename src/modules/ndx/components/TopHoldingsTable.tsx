import { useMemo, useState } from "react";
import { ArrowDownUp } from "lucide-react";
import type { SnapshotResponse } from "../types";
import { fmtNumber, fmtSigned, fmtUsdCompact } from "../utils/format";

interface TopHoldingsTableProps {
  data: SnapshotResponse;
}

type SortKey =
  | "rank"
  | "weightPct"
  | "forwardPE"
  | "fcfYieldPct"
  | "capexToOcfPct"
  | "roePct"
  | "drawdown52wPct";

export function TopHoldingsTable({ data }: TopHoldingsTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [asc, setAsc] = useState<boolean>(true);

  const sorted = useMemo(() => {
    const list = [...(data.topHoldings || [])];
    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return asc ? av - bv : bv - av;
    });
    return list;
  }, [data.topHoldings, sortKey, asc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setAsc(!asc);
    } else {
      setSortKey(key);
      setAsc(key === "rank");
    }
  }

  const agg = data.summary.topHoldingsAgg;

  return (
    <section className="terminal-card rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-slate-100">
            Top 12 重仓巨头估值与现金流质量透视
          </h2>
          <p className="text-xs text-slate-400">
            直接决定 NDX 约半壁江山：重点盯防 <span className="text-slate-200">AI CapEx/OCF</span> 与{" "}
            <span className="text-slate-200">FCF Yield</span> 剪刀差
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-300">
            聚合 FCF Yield:{" "}
            <strong className="text-cyan-300">{fmtNumber(agg.fcfYieldPct, 2, "%")}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-300">
            CapEx / OCF:{" "}
            <strong
              className={
                agg.capexToOcfPct !== null && agg.capexToOcfPct > 40
                  ? "text-amber-300"
                  : "text-emerald-300"
              }
            >
              {fmtNumber(agg.capexToOcfPct, 1, "%")}
            </strong>
          </span>
          <span className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-slate-300">
            加权 ROE: <strong className="text-slate-100">{fmtNumber(agg.weightedRoePct, 1, "%")}</strong>
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-[13px] tabular-nums">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2.5 px-2 font-medium cursor-pointer" onClick={() => toggleSort("rank")}>
                <span className="inline-flex items-center gap-1"># <ArrowDownUp className="w-3 h-3" /></span>
              </th>
              <th className="py-2.5 px-2 font-medium">标的</th>
              <th
                className="py-2.5 px-2 font-medium text-right cursor-pointer hover:text-slate-200"
                onClick={() => toggleSort("weightPct")}
              >
                权重
              </th>
              <th className="py-2.5 px-2 font-medium text-right">现价 / 涨跌</th>
              <th
                className="py-2.5 px-2 font-medium text-right cursor-pointer hover:text-slate-200"
                onClick={() => toggleSort("drawdown52wPct")}
              >
                距52W高点
              </th>
              <th
                className="py-2.5 px-2 font-medium text-right cursor-pointer hover:text-slate-200"
                onClick={() => toggleSort("forwardPE")}
              >
                Fwd P/E
              </th>
              <th className="py-2.5 px-2 font-medium text-right">TTM P/E</th>
              <th
                className="py-2.5 px-2 font-medium text-right cursor-pointer hover:text-slate-200"
                onClick={() => toggleSort("fcfYieldPct")}
              >
                FCF Yield
              </th>
              <th
                className="py-2.5 px-2 font-medium text-right cursor-pointer hover:text-slate-200"
                onClick={() => toggleSort("capexToOcfPct")}
              >
                CapEx/OCF
              </th>
              <th
                className="py-2.5 px-2 font-medium text-right cursor-pointer hover:text-slate-200"
                onClick={() => toggleSort("roePct")}
              >
                ROE / 净利率
              </th>
              <th className="py-2.5 px-2 font-medium text-right">市值 / FCF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {sorted.map((h) => (
              <tr key={h.symbol} className="hover:bg-slate-800/35 transition">
                <td className="py-2.5 px-2 text-slate-500 font-mono">{h.rank}</td>
                <td className="py-2.5 px-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-slate-100">{h.symbol}</span>
                    <span className="text-[10px] px-1 rounded bg-slate-800 text-slate-400">
                      {h.weightSource}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate max-w-[160px]">{h.name}</div>
                </td>
                <td className="py-2.5 px-2 text-right font-medium text-cyan-200">
                  {fmtNumber(h.weightPct, 2, "%")}
                </td>
                <td className="py-2.5 px-2 text-right">
                  <div className="text-slate-200">${fmtNumber(h.price, 2)}</div>
                  <div
                    className={`text-[11px] ${
                      (h.changePct ?? 0) >= 0 ? "text-rose-400" : "text-emerald-400"
                    }`}
                  >
                    {fmtSigned(h.changePct, 2, "%")}
                  </div>
                </td>
                <td
                  className={`py-2.5 px-2 text-right ${
                    (h.drawdown52wPct ?? 0) <= -15 ? "text-rose-300" : "text-slate-300"
                  }`}
                >
                  {fmtSigned(h.drawdown52wPct, 1, "%")}
                </td>
                <td className="py-2.5 px-2 text-right font-semibold text-slate-100">
                  {fmtNumber(h.forwardPE, 2, "x")}
                </td>
                <td className="py-2.5 px-2 text-right text-slate-400">
                  {fmtNumber(h.trailingPE, 2, "x")}
                </td>
                <td
                  className={`py-2.5 px-2 text-right ${
                    h.fcfYieldPct !== null && h.fcfYieldPct < 1.5
                      ? "text-amber-300"
                      : "text-emerald-300"
                  }`}
                >
                  {fmtNumber(h.fcfYieldPct, 2, "%")}
                </td>
                <td
                  className={`py-2.5 px-2 text-right ${
                    h.capexToOcfPct !== null && h.capexToOcfPct > 50
                      ? "text-rose-300 font-semibold"
                      : h.capexToOcfPct !== null && h.capexToOcfPct > 35
                      ? "text-amber-300"
                      : "text-slate-300"
                  }`}
                >
                  {fmtNumber(h.capexToOcfPct, 1, "%")}
                </td>
                <td className="py-2.5 px-2 text-right text-slate-300">
                  <div>{fmtNumber(h.roePct, 1, "%")}</div>
                  <div className="text-[11px] text-slate-500">净利 {fmtNumber(h.profitMarginPct, 1, "%")}</div>
                </td>
                <td className="py-2.5 px-2 text-right text-slate-300">
                  <div>{fmtUsdCompact(h.marketCap)}</div>
                  <div className="text-[11px] text-slate-500">FCF {fmtUsdCompact(h.fcf)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
