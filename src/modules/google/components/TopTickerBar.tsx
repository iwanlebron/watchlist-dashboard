import { RefreshCw, SlidersHorizontal, Activity, TrendingUp, TrendingDown } from 'lucide-react';
import type { MarketSnapshotResponse } from '../types/dashboard';
import type { ValuationVerdict } from '../lib/valuation';

interface TopTickerBarProps {
  snapshot: MarketSnapshotResponse | null;
  verdict: ValuationVerdict;
  isRefreshing: boolean;
  onRefreshNow: () => void;
  onOpenEditor: () => void;
}

const ZONE_BADGE_MAP: Record<ValuationVerdict['currentZone']['color'], string> = {
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  teal: 'bg-teal-500/15 text-teal-300 border-teal-500/40',
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
};

export function TopTickerBar({
  snapshot,
  verdict,
  isRefreshing,
  onRefreshNow,
  onOpenEditor,
}: TopTickerBarProps) {
  const goog = snapshot?.goog;
  const googl = snapshot?.googl;
  const sp500 = snapshot?.sp500;
  const t10 = snapshot?.treasury10Y;
  const isUp = (goog?.change ?? 0) >= 0;
  const status = snapshot?.sourceStatus ?? 'fallback';

  const statusDot =
    status === 'live'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
      : status === 'cached'
        ? 'bg-sky-400'
        : 'bg-amber-400';

  const statusText = status === 'live' ? '实时连接' : status === 'cached' ? '缓存同步' : '基线降级';
  const updatedTimeStr = snapshot?.fetchedAt
    ? new Date(snapshot.fetchedAt).toLocaleTimeString('zh-CN', { hour12: false })
    : '--:--:--';

  const googlSpread =
    goog && googl && googl.price > 0 ? ((goog.price - googl.price) / googl.price) * 100 : 0;

  return (
    <header className="border-b border-slate-800/80 bg-[#090d16]/95">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-3.5 py-3 sm:px-6">
        {/* Left: Symbol & Live Quote */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 font-bold text-sky-300">
              G
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight text-slate-100">
                  Alphabet Inc.
                </h1>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-xs font-medium text-sky-300">
                  NASDAQ: GOOG
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-xs font-medium ${ZONE_BADGE_MAP[verdict.currentZone.color]}`}
                >
                  {verdict.currentZone.shortLabel}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                实时估值与买卖点观察台 · Q3 2026 财报基线
              </p>
            </div>
          </div>

          <div className="h-8 w-px bg-slate-800 hidden md:block" />

          {/* Price Block */}
          <div className="flex items-baseline gap-3">
            <span className="font-mono-num text-2xl font-bold tracking-tight text-white">
              ${goog ? goog.price.toFixed(2) : '291.78'}
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono-num text-sm font-medium ${
                isUp ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {isUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
              {isUp ? '+' : ''}
              {(goog?.change ?? 0).toFixed(2)} ({isUp ? '+' : ''}
              {(goog?.changePercent ?? 0).toFixed(2)}%)
            </span>
          </div>

          {/* Macro & GOOGL Spread */}
          <div className="hidden xl:flex items-center gap-4 text-xs text-slate-400">
            <div className="rounded-md border border-slate-800 bg-slate-900/70 px-2.5 py-1">
              <span className="text-slate-500">GOOGL </span>
              <span className="font-mono-num text-slate-200">${(googl?.price ?? 295.16).toFixed(2)}</span>
              <span className="ml-1 font-mono-num text-slate-400">
                ({googlSpread >= 0 ? '+' : ''}
                {googlSpread.toFixed(2)}%)
              </span>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-900/70 px-2.5 py-1">
              <span className="text-slate-500">S&amp;P 500 </span>
              <span className="font-mono-num text-slate-200">
                {(sp500?.price ?? 7344.73).toFixed(0)}
              </span>
              <span
                className={`ml-1 font-mono-num ${
                  (sp500?.changePercent ?? 0) >= 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {(sp500?.changePercent ?? 0) >= 0 ? '+' : ''}
                {(sp500?.changePercent ?? 0).toFixed(2)}%
              </span>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-900/70 px-2.5 py-1">
              <span className="text-slate-500">10Y 美债 </span>
              <span className="font-mono-num text-amber-300">
                {(t10?.yieldPct ?? 4.92).toFixed(2)}%
              </span>
            </div>
          </div>
        </div>

        {/* Right: Live Status & Settings */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs">
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            <span className="hidden sm:inline text-slate-300">{statusText}</span>
            <Activity className="h-3 w-3 text-slate-500 hidden sm:inline" />
            <span className="font-mono-num text-[11px] text-slate-400">{updatedTimeStr}</span>
          </div>

          <button
            type="button"
            onClick={onRefreshNow}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>立即刷新</span>
          </button>

          <button
            type="button"
            onClick={onOpenEditor}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <span>财报参数</span>
          </button>
        </div>
      </div>

      {snapshot?.warning && (
        <div className="border-t border-amber-500/20 bg-amber-500/10 px-4 py-1 text-center text-xs text-amber-300">
          {snapshot.warning}
        </div>
      )}
    </header>
  );
}
