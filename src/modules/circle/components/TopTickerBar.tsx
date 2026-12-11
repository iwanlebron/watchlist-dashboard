"use client";

import { Activity, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { CORPORATE_CASH_B, DILUTED_SHARES_M } from "@circle/data/crcl-baseline";
import { fmtBillions, fmtSignedPct, fmtTimeLocal, fmtUsd } from "@circle/lib/format";
import type {
  MarketDataResponse,
  RatesDataResponse,
  StablecoinDataResponse,
  TradingSignalResult,
  ValuationResult,
} from "@circle/types/crcl";

interface TopTickerBarProps {
  market: MarketDataResponse;
  stablecoins: StablecoinDataResponse;
  rates: RatesDataResponse;
  valuation: ValuationResult;
  signal: TradingSignalResult;
  refreshing: boolean;
  onRefresh: () => void;
}

export function TopTickerBar({
  market,
  stablecoins,
  rates,
  valuation,
  signal,
  refreshing,
  onRefresh,
}: TopTickerBarProps) {
  const { quote } = market;
  const isUp = quote.change >= 0;
  const marketCapB = (quote.price * DILUTED_SHARES_M) / 1000;
  const enterpriseValueB = Math.max(0, marketCapB - CORPORATE_CASH_B);

  const allLive =
    market.source === "live" &&
    stablecoins.source === "live" &&
    rates.source === "live";

  return (
    <header className="border-b border-slate-800/80 bg-[#090d16]/95">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-3.5 py-3 sm:px-6">
        {/* Left: Brand & Live Price */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-300 shadow-inner">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-wider text-white">
                  NYSE: CRCL
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                  Circle Internet Group
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                全量基本面 · 链上 Nowcasting · 估值交易台
              </p>
            </div>
          </div>

          <div className="h-8 w-px bg-slate-800 hidden sm:block" />

          <div className="flex items-baseline gap-3">
            <span className="tabular-nums text-2xl font-bold tracking-tight text-white">
              {fmtUsd(quote.price)}
            </span>
            <span
              className={`tabular-nums inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
                isUp
                  ? "bg-rose-500/15 text-rose-300"
                  : "bg-emerald-500/15 text-emerald-300"
              }`}
            >
              {isUp ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {quote.change >= 0 ? "+" : ""}
              {quote.change.toFixed(2)} ({fmtSignedPct(quote.changePct)})
            </span>
          </div>
        </div>

        {/* Middle: Key Live Anchors */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="hidden md:block">
            <div className="text-[10px] text-slate-400">实时市值 / EV</div>
            <div className="tabular-nums font-semibold text-slate-200">
              {fmtBillions(marketCapB)} / {fmtBillions(enterpriseValueB)}
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[10px] text-slate-400">USDC 链上实时</div>
            <div className="tabular-nums font-semibold text-cyan-300">
              {fmtBillions(stablecoins.usdc.currentB)}{" "}
              <span className="text-[10px] text-slate-400">
                (市占 {stablecoins.usdc.sharePct.toFixed(1)}%)
              </span>
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[10px] text-slate-400">SOFR / 拟合 RRR</div>
            <div className="tabular-nums font-semibold text-amber-300">
              {rates.sofr.latest.toFixed(2)}% / {rates.impliedRrrPct.toFixed(2)}%
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">模型公允价值</div>
            <div className="tabular-nums font-semibold text-white">
              {fmtUsd(valuation.fairValue)}{" "}
              <span
                className={`text-[11px] ${
                  signal.upsideToFairPct >= 0
                    ? "text-emerald-300"
                    : "text-rose-300"
                }`}
              >
                ({fmtSignedPct(signal.upsideToFairPct, 1)})
              </span>
            </div>
          </div>
        </div>

        {/* Right: Verdict Badge & Refresh */}
        <div className="flex items-center gap-2.5">
          <div
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${signal.ratingBadgeClass}`}
          >
            {signal.ratingLabel} · {signal.currentZoneLabel}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-200 transition hover:border-sky-500/50 hover:text-sky-200 disabled:opacity-60 cursor-pointer"
            title="立即刷新实时股价、链上稳定币与利率"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                allLive ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
            <span className="hidden sm:inline">
              {allLive ? "LIVE" : "部分缓存"}
            </span>
            <span className="tabular-nums text-[10px] text-slate-400">
              {fmtTimeLocal(market.fetchedAt)}
            </span>
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-sky-300" : ""}`}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
