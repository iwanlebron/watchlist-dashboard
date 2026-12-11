import type { SnapshotResponse } from "../types";
import { fmtNumber, fmtSigned } from "../utils/format";

interface KpiStripProps {
  data: SnapshotResponse;
}

export function KpiStrip({ data }: KpiStripProps) {
  const s = data.summary;

  const cards = [
    {
      title: "NDX 现价 / 52周高点回撤",
      main: fmtNumber(s.ndx.price, 2),
      mainTone: "text-slate-100",
      subTop: `当日 ${fmtSigned(s.ndx.changePct, 2, "%")} · YTD ${fmtSigned(s.ndx.ytdPct, 2, "%")}`,
      subBottom: `距52W高点 ${fmtSigned(s.ndx.drawdownFrom52wHighPct, 2, "%")} · 偏离MA200 ${fmtSigned(
        s.ndx.aboveMa200Pct,
        2,
        "%"
      )}`,
      tag: `QQQ $${fmtNumber(s.qqq.price, 2)}`,
    },
    {
      title: "NDX 加权 Forward P/E",
      main: s.weightedForwardPE !== null ? `${s.weightedForwardPE.toFixed(2)}x` : "--",
      mainTone:
        s.weightedForwardPE !== null && s.weightedForwardPE <= 22
          ? "text-emerald-300"
          : s.weightedForwardPE !== null && s.weightedForwardPE > 27
          ? "text-rose-300"
          : "text-amber-300",
      subTop: `加权TTM ${fmtNumber(s.weightedTrailingPE, 2, "x")} · 中位数 ${fmtNumber(
        s.medianForwardPE,
        2,
        "x"
      )}`,
      subBottom: `覆盖 ${s.coverageCount}/${s.constituentCount} 只成分股 (${fmtNumber(
        s.coverageWeightPct,
        1,
        "%"
      )} 权重)`,
      tag: `QQQ TTM ${fmtNumber(s.qqq.officialTrailingPE, 2, "x")}`,
    },
    {
      title: "名义 ERP (股权风险溢价)",
      main: fmtSigned(s.erpNominalPct, 2, "%"),
      mainTone:
        s.erpNominalPct !== null && s.erpNominalPct < 0.3
          ? "text-rose-300"
          : s.erpNominalPct !== null && s.erpNominalPct >= 1.5
          ? "text-emerald-300"
          : "text-amber-300",
      subTop: `盈利收益率 (1/PE): ${fmtNumber(s.earningsYieldPct, 2, "%")}`,
      subBottom: `相对TIPS实际利差: ${fmtSigned(s.erpRealSpreadPct, 2, "%")}`,
      tag: "1/FwdPE - US10Y",
    },
    {
      title: "10Y 美债名义 / 实际利率",
      main: `${fmtNumber(s.us10yYield, 2, "%")} / ${fmtNumber(s.tips10yYield, 2, "%")}`,
      mainTone:
        s.us10yYield !== null && s.us10yYield >= 4.75 ? "text-rose-300" : "text-slate-100",
      subTop: `US10Y 变动 ${
        s.us10yDeltaBps !== null ? `${s.us10yDeltaBps > 0 ? "+" : ""}${s.us10yDeltaBps} bps` : "--"
      } · TIPS ${
        s.tips10yDeltaBps !== null ? `${s.tips10yDeltaBps > 0 ? "+" : ""}${s.tips10yDeltaBps} bps` : "--"
      }`,
      subBottom: `10Y隐含通胀预期 (Breakeven): ${fmtNumber(s.breakeven10yPct, 2, "%")}`,
      tag: `FRED ${s.us10yDate ?? ""}`,
    },
    {
      title: "指数 PEG / 隐含 EPS 增速",
      main: fmtNumber(s.indexPeg, 2),
      mainTone:
        s.indexPeg !== null && s.indexPeg <= 1.2
          ? "text-emerald-300"
          : s.indexPeg !== null && s.indexPeg > 1.8
          ? "text-rose-300"
          : "text-amber-300",
      subTop: `隐含未来12M EPS增速: ${fmtSigned(s.impliedEpsGrowthPct, 1, "%")}`,
      subBottom: `Top12 FCF Yield ${fmtNumber(
        s.topHoldingsAgg.fcfYieldPct,
        2,
        "%"
      )} · CapEx/OCF ${fmtNumber(s.topHoldingsAgg.capexToOcfPct, 1, "%")}`,
      tag: `ROE ${fmtNumber(s.topHoldingsAgg.weightedRoePct, 1, "%")}`,
    },
    {
      title: "等权 QQQE / 波动率 VXN",
      main: `${fmtNumber(s.qqqe.equalForwardPE, 2, "x")} / ${fmtNumber(s.vxn, 2)}`,
      mainTone: "text-cyan-200",
      subTop: `YTD: QQQE ${fmtSigned(s.qqqe.ytdPct, 1, "%")} vs QQQ ${fmtSigned(
        s.qqq.ytdPct,
        1,
        "%"
      )}`,
      subBottom: `Top10 权重 ${fmtNumber(s.top10WeightPct, 1, "%")} · QQQ/SPY TTM ${fmtNumber(
        s.qqqSpyTrailingPeRatio,
        2,
        "x"
      )}`,
      tag: `SPY YTD ${fmtSigned(s.spy.ytdPct, 1, "%")}`,
    },
  ];

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
      {cards.map((c) => (
        <div key={c.title} className="terminal-card rounded-xl p-4 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">{c.title}</span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-slate-700/70 tabular-nums">
              {c.tag}
            </span>
          </div>
          <div className={`text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums ${c.mainTone}`}>
            {c.main}
          </div>
          <div className="space-y-1 text-xs text-slate-400 tabular-nums border-t border-slate-800/80 pt-2">
            <div className="text-slate-300">{c.subTop}</div>
            <div className="text-slate-400">{c.subBottom}</div>
          </div>
        </div>
      ))}
    </section>
  );
}
