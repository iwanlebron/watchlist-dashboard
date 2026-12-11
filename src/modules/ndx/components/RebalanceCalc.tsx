import { useState } from "react";
import { Scale } from "lucide-react";
import type { SnapshotResponse } from "../types";
import { fmtNumber } from "../utils/format";

interface RebalanceCalcProps {
  data: SnapshotResponse;
}

export function RebalanceCalc({ data }: RebalanceCalcProps) {
  const [ndxValue, setNdxValue] = useState<number>(60000);
  const [defensiveValue, setDefensiveValue] = useState<number>(40000);
  const [targetPct, setTargetPct] = useState<number>(60);
  const [bandPct, setBandPct] = useState<number>(10);

  const total = Math.max(0, ndxValue) + Math.max(0, defensiveValue);
  const currentPct = total > 0 ? (ndxValue / total) * 100 : 0;
  const diffPct = currentPct - targetPct;
  const targetNdxAmount = total * (targetPct / 100);
  const deltaAmount = ndxValue - targetNdxAmount; // >0 需要止盈卖出 NDX，<0 需要补仓买入 NDX

  const triggered = Math.abs(diffPct) >= bandPct;
  const isOverweight = deltaAmount > 0;

  // 结合当前估值红绿灯给出的纪律提醒
  const fPe = data.summary.weightedForwardPE;
  const erp = data.summary.erpNominalPct;
  let valuationNote = "按既定再平衡纪律执行即可。";
  if (triggered && isOverweight) {
    valuationNote =
      fPe !== null && fPe <= 22
        ? "触发上限再平衡，但当前 Forward P/E 并不算贵，建议只减超配部分，切勿清仓。"
        : "触发上限再平衡且估值不算便宜，可按计划将超配部分落袋转入防守资产。";
  } else if (triggered && !isOverweight) {
    valuationNote =
      erp !== null && erp < 0.3
        ? "触发下限再平衡（可逢跌接回 NDX），但当前 ERP 偏低且利率仍高，建议分 2–3 批执行而非一次性梭哈。"
        : "触发下限再平衡，适合用防守仓位分批补回目标比例。";
  }

  return (
    <section className="terminal-card rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm sm:text-base font-semibold text-slate-100">
            仓位再平衡 & 局部止盈纪律计算器
          </h2>
        </div>
        <span className="text-xs text-slate-400">
          用“目标比例 ± 偏离阈值”替代主观猜顶，避免踏空或情绪化割肉
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">当前 NDX/QQQ 持仓 ($)</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={ndxValue}
              onChange={(e) => setNdxValue(Number(e.target.value) || 0)}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">防守资产 / 现金 ($)</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={defensiveValue}
              onChange={(e) => setDefensiveValue(Number(e.target.value) || 0)}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">目标 NDX 占比 (%)</span>
            <input
              type="number"
              min={5}
              max={95}
              value={targetPct}
              onChange={(e) => setTargetPct(Math.min(95, Math.max(5, Number(e.target.value) || 60)))}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-cyan-400"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">触发阈值 (±%)</span>
            <input
              type="number"
              min={2}
              max={30}
              value={bandPct}
              onChange={(e) => setBandPct(Math.min(30, Math.max(2, Number(e.target.value) || 10)))}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-100 tabular-nums focus:outline-none focus:border-cyan-400"
            />
          </label>
        </div>

        <div className="lg:col-span-5 rounded-lg bg-slate-900/90 border border-slate-800 p-3.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="text-slate-400">
              当前占比: <strong className="text-slate-100">{fmtNumber(currentPct, 1, "%")}</strong>{" "}
              (目标 {targetPct}% ± {bandPct}%)
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                triggered
                  ? isOverweight
                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                    : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : "bg-slate-800 text-slate-300 border-slate-700"
              }`}
            >
              {triggered ? (isOverweight ? "触发局部止盈" : "触发低吸补仓") : "暂未触发阈值"}
            </span>
          </div>
          <div className="text-sm font-semibold text-slate-100 tabular-nums">
            {total === 0
              ? "请输入持仓金额"
              : Math.abs(deltaAmount) < 10
              ? "仓位已基本对齐目标比例"
              : isOverweight
              ? `偏离 +${diffPct.toFixed(1)}% · 建议卖出 NDX $${Math.abs(deltaAmount).toLocaleString(
                  "en-US",
                  { maximumFractionDigits: 0 }
                )} 转入防守资产`
              : `偏离 ${diffPct.toFixed(1)}% · 建议买入 NDX $${Math.abs(deltaAmount).toLocaleString(
                  "en-US",
                  { maximumFractionDigits: 0 }
                )} 补回目标权重`}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">{valuationNote}</p>
        </div>
      </div>
    </section>
  );
}
