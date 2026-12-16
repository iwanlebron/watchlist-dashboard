import { useState } from 'react';
import {
  Activity,
  BarChart3,
  Coins,
  Database,
  RefreshCw,
  SlidersHorizontal,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { ActionSignalResult } from '../lib/valuation';
import type { MarketSnapshot, TabKey } from '../types/financials';

interface HeaderBarProps {
  market: MarketSnapshot;
  latestQuarterLabel: string;
  signal: ActionSignalResult;
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  onPriceChange: (priceHkd: number) => void;
  onRefreshQuote: () => Promise<void>;
  isRefreshing: boolean;
  quoteNotice: string | null;
}

const TABS: Array<{ key: TabKey; label: string; icon: typeof SlidersHorizontal }> = [
  { key: 'overview', label: '估值中枢与沙盒', icon: SlidersHorizontal },
  { key: 'fundamentals', label: '基本面与 AI 周期', icon: BarChart3 },
  { key: 'shareholder', label: '筹码回报与投资组合', icon: Coins },
  { key: 'data', label: '季报库与公式口径', icon: Database },
];

export function HeaderBar({
  market,
  latestQuarterLabel,
  signal,
  activeTab,
  onTabChange,
  onPriceChange,
  onRefreshQuote,
  isRefreshing,
  quoteNotice,
}: HeaderBarProps) {
  const [editingPrice, setEditingPrice] = useState(false);
  const [draftPrice, setDraftPrice] = useState(market.priceHkd.toFixed(2));

  const badgeToneMap = {
    strong_buy: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    buy: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    hold: 'border-slate-600/60 bg-slate-800/80 text-slate-200',
    trim: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    strong_sell: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  } as const;

  const dailyDiff = market.priceHkd - market.prevCloseHkd;
  const dailyPct = market.prevCloseHkd > 0 ? (dailyDiff / market.prevCloseHkd) * 100 : 0;
  const rangeSpan = Math.max(1, market.week52HighHkd - market.week52LowHkd);
  const rangePosPct = Math.min(
    100,
    Math.max(0, ((market.priceHkd - market.week52LowHkd) / rangeSpan) * 100),
  );

  const commitPrice = () => {
    const parsed = Number(draftPrice);
    if (Number.isFinite(parsed) && parsed > 10 && parsed < 5000) {
      onPriceChange(Number(parsed.toFixed(2)));
    } else {
      setDraftPrice(market.priceHkd.toFixed(2));
    }
    setEditingPrice(false);
  };

  return (
    <>
      <header className="border-b border-slate-800/80 bg-[#090d16]/95">
        <div className="mx-auto max-w-[1440px] px-3.5 py-3 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* 左侧品牌与现价 */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
                  <Activity className="h-5 w-5" />
                </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-semibold tracking-tight text-slate-100 sm:text-lg">
                    腾讯估值观察台
                  </h1>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-sky-300">
                    00700.HK
                  </span>
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-300">
                    财报基准 {latestQuarterLabel}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    {market.isLiveQuote ? (
                      <Wifi className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <WifiOff className="h-3 w-3 text-slate-500" />
                    )}
                    {market.asOfDate}
                  </span>
                  <span>·</span>
                  <span className="tabular-nums">CNY/HKD {market.cnyToHkd.toFixed(4)}</span>
                  <span>·</span>
                  <span className="tabular-nums">10Y 美债 {market.us10yYieldPct.toFixed(2)}%</span>
                </div>
              </div>
            </div>

            <div className="h-8 w-px bg-slate-800 hidden sm:block" />

            {/* 可点击模拟现价 + 52周水位 */}
            <div className="flex items-center gap-4">
              <div>
                <div className="text-[11px] text-slate-400">当前股价（点击可改价测算）</div>
                <div className="flex items-baseline gap-2">
                  {editingPrice ? (
                    <input
                      type="number"
                      step="0.5"
                      value={draftPrice}
                      onChange={(e) => setDraftPrice(e.target.value)}
                      onBlur={commitPrice}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) commitPrice();
                        if (e.key === 'Escape') {
                          setDraftPrice(market.priceHkd.toFixed(2));
                          setEditingPrice(false);
                        }
                      }}
                      autoFocus
                      className="w-28 rounded border border-sky-500 bg-slate-900 px-2 py-0.5 font-mono text-xl font-bold text-white outline-none tabular-nums"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftPrice(market.priceHkd.toFixed(2));
                        setEditingPrice(true);
                      }}
                      title="点击输入任意模拟股价（HKD）"
                      className="group flex items-baseline gap-1 text-left"
                    >
                      <span className="font-mono text-xl font-bold text-white tabular-nums group-hover:text-sky-300 transition-colors">
                        HK${market.priceHkd.toFixed(2)}
                      </span>
                    </button>
                  )}
                  <span
                    className={`font-mono text-xs font-medium tabular-nums ${
                      dailyDiff >= 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {dailyDiff >= 0 ? '+' : ''}
                    {dailyDiff.toFixed(2)} ({dailyPct >= 0 ? '+' : ''}
                    {dailyPct.toFixed(2)}%)
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                      badgeToneMap[signal.status]
                    }`}
                    title={`综合估值温度：${signal.temperatureScore}° / 100°`}
                  >
                    {signal.shortBadge} · {signal.temperatureScore}°
                  </span>
                </div>
              </div>

              <div className="hidden md:block w-36">
                <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
                  <span>52W {market.week52LowHkd.toFixed(0)}</span>
                  <span>{rangePosPct.toFixed(0)}%</span>
                  <span>{market.week52HighHkd.toFixed(0)}</span>
                </div>
                <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-400"
                    style={{ width: `${rangePosPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

            {/* 右侧刷新按钮与提示 */}
            <div className="flex flex-wrap items-center gap-2.5">
              {quoteNotice && (
                <span className="max-w-[200px] sm:max-w-xs truncate text-xs text-slate-400" title={quoteNotice}>
                  {quoteNotice}
                </span>
              )}
              <button
                type="button"
                onClick={onRefreshQuote}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/60 hover:bg-slate-800 hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-sky-400' : ''}`} />
                {isRefreshing ? '拉取中...' : '刷新实时行情'}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Unified Sub-Navigation Tabs */}
      <nav aria-label="腾讯看板子导航" className="border-b border-slate-800/80 bg-[#0b111d]/80">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 overflow-x-auto no-scrollbar mobile-tab-scroller px-safe sm:px-6">
          <div className="flex items-center gap-1 py-2">
            {TABS.map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => {
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                    onTabChange(key);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 sm:py-1.5 text-xs font-medium transition active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/35 shadow-sm'
                      : 'text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="hidden md:block text-[11px] text-slate-400 shrink-0">
            财报基准 {latestQuarterLabel} · 点击现价可模拟测算
          </div>
        </div>
      </nav>
    </>
  );
}
