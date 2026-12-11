"use client";

import { AlertTriangle, Crosshair, ShieldAlert, Sparkles } from "lucide-react";
import { fmtSignedPct, fmtUsd } from "@circle/lib/format";
import type { TradingSignalResult, ValuationResult } from "@circle/types/crcl";

interface ValuationVerdictCardProps {
  currentPrice: number;
  valuation: ValuationResult;
  signal: TradingSignalResult;
  usdcCurrentB: number;
  onOpenValuationLab: () => void;
}

export function ValuationVerdictCard({
  currentPrice,
  valuation,
  signal,
  usdcCurrentB,
  onOpenValuationLab,
}: ValuationVerdictCardProps) {
  // Position on ruler from strongBuyLow to sellLow * 1.15
  const minRuler = signal.zones[0].low * 0.9;
  const maxRuler = signal.zones[4].low * 1.15;
  const span = Math.max(1, maxRuler - minRuler);
  const pricePos = Math.max(
    2,
    Math.min(98, ((currentPrice - minRuler) / span) * 100)
  );
  const fairPos = Math.max(
    2,
    Math.min(98, ((valuation.fairValue - minRuler) / span) * 100)
  );

  return (
    <div className="terminal-card flex h-full flex-col justify-between rounded-xl p-4">
      <div>
        {/* Verdict Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">
                估值结论与买卖点位雷达
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-300 leading-relaxed">
              {signal.headlineVerdict}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-bold ${signal.ratingBadgeClass}`}
          >
            {signal.ratingLabel}
          </span>
        </div>

        {/* Fair value vs Current Price summary */}
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-center">
          <div>
            <div className="text-[10px] text-slate-400">当前实时价</div>
            <div className="tabular-nums text-base font-bold text-white">
              {fmtUsd(currentPrice)}
            </div>
          </div>
          <div className="border-x border-slate-800">
            <div className="text-[10px] text-slate-400">加权公允价值</div>
            <div className="tabular-nums text-base font-bold text-cyan-300">
              {fmtUsd(valuation.fairValue)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">安全边际 / 空间</div>
            <div
              className={`tabular-nums text-base font-bold ${
                signal.upsideToFairPct >= 0
                  ? "text-emerald-300"
                  : "text-rose-300"
              }`}
            >
              {fmtSignedPct(signal.upsideToFairPct, 1)}
            </div>
          </div>
        </div>

        {/* Visual Price Ruler */}
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[10px] text-slate-400">
            <span>极度便宜 ({fmtUsd(minRuler, 0)})</span>
            <span>公允中枢 {fmtUsd(valuation.fairValue)}</span>
            <span>极度高估 ({fmtUsd(maxRuler, 0)})</span>
          </div>
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-gradient-to-r from-emerald-500/70 via-amber-400/70 to-rose-500/70">
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-cyan-200 shadow-[0_0_8px_#22d3ee]"
              style={{ left: `${fairPos}%` }}
              title={`公允价值 ${fmtUsd(valuation.fairValue)}`}
            />
            <div
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950 bg-white shadow"
              style={{ left: `${pricePos}%` }}
              title={`当前股价 ${fmtUsd(currentPrice)}`}
            />
          </div>
        </div>

        {/* 5 Action Price Zones */}
        <div className="mt-3 space-y-1.5">
          {signal.zones.map((z) => {
            const isCurrent = z.id === signal.currentZoneId;
            return (
              <div
                key={z.id}
                className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition ${
                  isCurrent
                    ? `${z.bgClass} ${z.borderClass} ring-1 ring-white/20`
                    : "border-slate-800/80 bg-slate-900/40"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: z.color }}
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-semibold ${
                          isCurrent ? z.textClass : "text-slate-200"
                        }`}
                      >
                        {z.label}
                      </span>
                      {isCurrent && (
                        <span className="rounded bg-white/15 px-1 py-0.2 text-[9px] font-bold text-white">
                          当前所在
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {z.actionHint}
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-semibold text-slate-100">
                    {z.high
                      ? `${fmtUsd(z.low)} – ${fmtUsd(z.high)}`
                      : `≥ ${fmtUsd(z.low)}`}
                  </div>
                  <div
                    className={`text-[10px] ${
                      z.distancePct >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    距现价 {fmtSignedPct(z.distancePct, 1)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Action & Reverse DCF Snapshot */}
      <div className="mt-3 space-y-2 border-t border-slate-800 pt-2.5 text-xs">
        <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/25 p-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              照妖镜：当前股价隐含 USDC 预期
            </span>
            <button
              type="button"
              onClick={onOpenValuationLab}
              className="text-[11px] text-cyan-300 underline-offset-2 hover:underline"
            >
              调参验证 →
            </button>
          </div>
          <p className="mt-1 text-[11px] text-slate-300">
            按当前参数，现价 {fmtUsd(currentPrice)} 隐含市场只需 USDC 均值达到{" "}
            <span className="tabular-nums font-bold text-white">
              ${valuation.modelD.impliedUsdcRequiredB.toFixed(1)}B
            </span>
            （较当前实时 ${usdcCurrentB.toFixed(1)}B{" "}
            <span
              className={
                valuation.modelD.usdcGapPct <= 0
                  ? "text-emerald-300 font-semibold"
                  : "text-amber-300 font-semibold"
              }
            >
              {fmtSignedPct(valuation.modelD.usdcGapPct, 1)}
            </span>
            ）。
          </p>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-rose-500/20 bg-rose-950/20 p-2 text-[11px] text-slate-300">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <div>
            <span className="font-semibold text-rose-300">
              风控 / 逻辑证伪参考位 {fmtUsd(signal.invalidationPrice)}：
            </span>
            {signal.invalidationReason}
          </div>
        </div>

        <div className="flex items-start gap-1.5 text-[11px] text-slate-400">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>{signal.actionPlan}</span>
        </div>
      </div>
    </div>
  );
}
