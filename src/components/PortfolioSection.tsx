import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Pencil, PieChart, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import type { FearGreedItem, MacroAnchorItem, WatchlistRoute } from './OverviewHub';
import { PortfolioEditorModal } from './PortfolioEditorModal';
import {
  computePortfolioSummary,
  formatCurrencyAmount,
  formatNativePrice,
  type DisplayCurrency,
  type PortfolioApiResponse,
} from '../lib/portfolioAdvisor';
import { useAuth } from './AuthGate';
import { readSwrCache, writeSwrCache } from '../lib/swrCache';

const CURRENCY_STORAGE_KEY = 'watchlist_portfolio_currency';

const STOCK_BAR_COLORS = [
  'bg-sky-500',
  'bg-violet-500',
  'bg-amber-500',
  'bg-cyan-500',
  'bg-indigo-500',
  'bg-pink-500',
];

const STOCK_COST_BAR_COLORS = [
  'bg-sky-500/40',
  'bg-violet-500/40',
  'bg-amber-500/40',
  'bg-cyan-500/40',
  'bg-indigo-500/40',
  'bg-pink-500/40',
];

const CASH_BAR_COLORS = ['bg-emerald-500', 'bg-teal-500', 'bg-lime-500'];
const CASH_COST_BAR_COLORS = ['bg-emerald-500/40', 'bg-teal-500/40', 'bg-lime-500/40'];

interface PortfolioSectionProps {
  refreshNonce: number;
  sentiment: {
    usStock: FearGreedItem;
    crypto: FearGreedItem;
    macro: {
      us10y: MacroAnchorItem;
      vix: MacroAnchorItem;
      dxy: MacroAnchorItem;
      btc: MacroAnchorItem;
    };
  };
  onSelectRoute: (route: WatchlistRoute) => void;
}

export function PortfolioSection({
  refreshNonce,
  sentiment,
  onSelectRoute,
}: PortfolioSectionProps) {
  const { markLocked } = useAuth();
  const [data, setData] = useState<PortfolioApiResponse | null>(
    () => readSwrCache<PortfolioApiResponse>('swr_portfolio_v1'),
  );
  const [loading, setLoading] = useState(
    () => !readSwrCache<PortfolioApiResponse>('swr_portfolio_v1'),
  );
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>(() => {
    try {
      const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
      if (saved === 'USD' || saved === 'CNY') return saved;
    } catch {
      // ignore
    }
    return 'USD';
  });

  const handleCurrencyChange = (next: DisplayCurrency) => {
    setDisplayCurrency(next);
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const fetchPortfolio = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/portfolio', {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (res.status === 401) {
        setData(null);
        markLocked();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as PortfolioApiResponse;
      setData(json);
      writeSwrCache('swr_portfolio_v1', json);
    } catch (err) {
      setError(err instanceof Error ? err.message : '持仓加载失败');
    } finally {
      setLoading(false);
    }
  }, [markLocked]);

  useEffect(() => {
    void fetchPortfolio();
  }, [fetchPortfolio, refreshNonce]);

  const summary = useMemo(() => {
    if (!data) return null;
    return computePortfolioSummary({
      portfolio: data.portfolio,
      quotes: data.quotes,
      fx: data.fx,
      displayCurrency,
      sentiment,
    });
  }, [data, displayCurrency, sentiment]);

  const maxAbsPnl = useMemo(() => {
    if (!summary || summary.holdings.length === 0) return 1;
    return Math.max(1, ...summary.holdings.map((h) => Math.abs(h.usdPnl)));
  }, [summary]);

  const cashParts = useMemo(() => {
    if (!data) return '';
    const parts: string[] = [];
    if (data.portfolio.cash.USD > 0) parts.push(`$${data.portfolio.cash.USD.toLocaleString('en-US')}`);
    if (data.portfolio.cash.CNY > 0) parts.push(`¥${(data.portfolio.cash.CNY / 10000).toFixed(1)}万`);
    if (data.portfolio.cash.HKD > 0) parts.push(`HK$${data.portfolio.cash.HKD.toLocaleString('en-US')}`);
    return parts.join(' + ') || '无现金';
  }, [data]);

  return (
    <section className="space-y-3">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
          <Wallet className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>我的持仓 · 仓位体检</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg p-0.5 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[11px] font-semibold">
            {(['USD', 'CNY'] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => handleCurrencyChange(cur)}
                className={`px-2 py-0.5 rounded-md transition cursor-pointer ${
                  displayCurrency === cur
                    ? 'bg-[var(--surface-card)] text-[var(--accent)] shadow-xs'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cur === 'USD' ? 'USD $' : 'CNY ¥'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            disabled={!data}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer disabled:opacity-50"
          >
            <Pencil className="w-3 h-3" />
            <span>编辑持仓</span>
          </button>
        </div>
      </div>

      {loading && !summary ? (
        <div className="unified-card rounded-2xl p-5 text-xs text-[var(--text-muted)] text-center">
          正在从云端同步持仓与实时行情…
        </div>
      ) : error && !summary ? (
        <div className="unified-card rounded-2xl p-4 text-xs text-rose-500">
          持仓加载异常：{error}
        </div>
      ) : summary && data ? (
        <div className="space-y-3">
          {/* 4-cell Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="unified-card rounded-2xl px-3.5 py-3 space-y-1">
              <div className="text-[11px] text-[var(--text-muted)]">总资产净值</div>
              <div className="text-lg sm:text-xl font-bold tabular-nums text-[var(--text-primary)]">
                {formatCurrencyAmount(summary.totalNetWorth, summary.displayCurrency)}
              </div>
              <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                ≈ {formatCurrencyAmount(summary.altCurrencyNetWorth, summary.altCurrency, true)}
              </div>
            </div>

            <div className="unified-card rounded-2xl px-3.5 py-3 space-y-1">
              <div className="text-[11px] text-[var(--text-muted)]">持仓总市值</div>
              <div className="text-lg sm:text-xl font-bold tabular-nums text-[var(--text-primary)]">
                {formatCurrencyAmount(summary.totalEquityValue, summary.displayCurrency)}
              </div>
              <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                股票仓位 {summary.equityRatioPct.toFixed(1)}%
              </div>
            </div>

            <div className="unified-card rounded-2xl px-3.5 py-3 space-y-1">
              <div className="text-[11px] text-[var(--text-muted)]">累计总浮盈亏</div>
              <div
                className={`text-lg sm:text-xl font-bold tabular-nums ${
                  summary.totalUnrealizedPnl >= 0 ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {summary.totalUnrealizedPnl >= 0 ? '+' : ''}
                {formatCurrencyAmount(summary.totalUnrealizedPnl, summary.displayCurrency)}
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] tabular-nums">
                <span
                  className={`font-semibold ${
                    summary.totalUnrealizedPnlPct >= 0 ? 'text-rose-500' : 'text-emerald-500'
                  }`}
                >
                  {summary.totalUnrealizedPnlPct >= 0 ? '+' : ''}
                  {summary.totalUnrealizedPnlPct.toFixed(2)}% 总资金
                </span>
                <span className="text-[var(--text-faint)]">·</span>
                <span
                  className={summary.totalDayPnl >= 0 ? 'text-rose-500' : 'text-emerald-500'}
                >
                  日 {summary.totalDayPnl >= 0 ? '+' : ''}
                  {formatCurrencyAmount(summary.totalDayPnl, summary.displayCurrency, true)}
                </span>
              </div>
            </div>

            <div className="unified-card rounded-2xl px-3.5 py-3 space-y-1">
              <div className="text-[11px] text-[var(--text-muted)]">可用现金储备</div>
              <div className="text-lg sm:text-xl font-bold tabular-nums text-[var(--text-primary)]">
                {formatCurrencyAmount(summary.totalCashValue, summary.displayCurrency)}
              </div>
              <div className="text-[11px] tabular-nums text-[var(--text-muted)] truncate" title={cashParts}>
                现金 {summary.cashRatioPct.toFixed(1)}% · {cashParts}
              </div>
            </div>
          </div>

          {/* Unified Card: Allocation Breakdown & Profit/Loss Details */}
          <div className="unified-card rounded-2xl p-4 space-y-4">
            {/* Header: Title + Status Badge + Capital Flow Summary */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center gap-2">
                <PieChart className="w-4 h-4 text-[var(--accent)] shrink-0" />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  持仓占比与盈亏明细
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    summary.totalUnrealizedPnl >= 0
                      ? 'bg-rose-500/12 text-rose-500 border-rose-500/25'
                      : 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25'
                  }`}
                >
                  {summary.totalUnrealizedPnl >= 0 ? (
                    <TrendingUp className="w-3 h-3 shrink-0" />
                  ) : (
                    <TrendingDown className="w-3 h-3 shrink-0" />
                  )}
                  <span>{summary.totalUnrealizedPnl >= 0 ? '总体盈利' : '总体亏损'}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-[var(--text-muted)]">
                <span>
                  总本金{' '}
                  <strong className="text-[var(--text-secondary)]">
                    {formatCurrencyAmount(summary.totalCapitalValue, summary.displayCurrency)}
                  </strong>
                </span>
                <span>→</span>
                <span>
                  总资产{' '}
                  <strong className="text-[var(--text-primary)]">
                    {formatCurrencyAmount(summary.totalNetWorth, summary.displayCurrency)}
                  </strong>
                </span>
                <span
                  className={`font-bold ${
                    summary.totalUnrealizedPnl >= 0 ? 'text-rose-500' : 'text-emerald-500'
                  }`}
                >
                  {summary.totalUnrealizedPnl >= 0 ? '+' : ''}
                  {formatCurrencyAmount(summary.totalUnrealizedPnl, summary.displayCurrency)} (
                  {summary.totalUnrealizedPnlPct >= 0 ? '+' : ''}
                  {summary.totalUnrealizedPnlPct.toFixed(2)}% · 按总资金)
                </span>
                <span className="text-[var(--text-faint)]">
                  股票成本 {formatCurrencyAmount(summary.totalCostValue, summary.displayCurrency)} · 持仓{' '}
                  {summary.totalEquityPnlPct >= 0 ? '+' : ''}
                  {summary.totalEquityPnlPct.toFixed(1)}%
                </span>
              </div>
            </div>

            {/* Macro split bars: Current Value vs Invested Cost */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                <span className="font-semibold">股票与现金总配比</span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-1.5 rounded-full bg-sky-500" />
                    <span>当前市值（按总资产）</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-1.5 rounded-full bg-sky-500/40" />
                    <span>投入成本（按总本金）</span>
                  </span>
                </div>
              </div>

              {/* Macro Bar 1: Current Value */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[var(--text-primary)]">现值</span>
                    <span className="text-[var(--text-faint)]">
                      总资产 {formatCurrencyAmount(summary.totalNetWorth, summary.displayCurrency)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-sky-500" />
                      <span className="text-[var(--text-muted)]">股票</span>
                      <strong className="text-[var(--text-primary)]">
                        {summary.equityRatioPct.toFixed(1)}%
                      </strong>
                      <span className="hidden sm:inline text-[var(--text-faint)]">
                        ({formatCurrencyAmount(summary.totalEquityValue, summary.displayCurrency)})
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="text-[var(--text-muted)]">现金</span>
                      <strong className="text-[var(--text-primary)]">
                        {summary.cashRatioPct.toFixed(1)}%
                      </strong>
                      <span className="hidden sm:inline text-[var(--text-faint)]">
                        ({formatCurrencyAmount(summary.totalCashValue, summary.displayCurrency)})
                      </span>
                    </span>
                  </div>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)] gap-0.5">
                  {summary.equityRatioPct > 0 && (
                    <div
                      className="bg-sky-500 transition-all duration-500"
                      style={{ width: `${summary.equityRatioPct}%` }}
                      title={`当前股票市值占比 ${summary.equityRatioPct.toFixed(1)}%`}
                    />
                  )}
                  {summary.cashRatioPct > 0 && (
                    <div
                      className="bg-emerald-500/80 transition-all duration-500"
                      style={{ width: `${summary.cashRatioPct}%` }}
                      title={`当前现金占比 ${summary.cashRatioPct.toFixed(1)}%`}
                    />
                  )}
                </div>
              </div>

              {/* Macro Bar 2: Invested Cost */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-[var(--text-secondary)]">成本</span>
                    <span className="text-[var(--text-faint)]">
                      总本金 {formatCurrencyAmount(summary.totalCapitalValue, summary.displayCurrency)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-sky-500/40" />
                      <span className="text-[var(--text-faint)]">股票</span>
                      <span className="font-semibold text-[var(--text-secondary)]">
                        {summary.costEquityRatioPct.toFixed(1)}%
                      </span>
                      <span className="hidden sm:inline text-[var(--text-faint)]">
                        ({formatCurrencyAmount(summary.totalCostValue, summary.displayCurrency)})
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500/40" />
                      <span className="text-[var(--text-faint)]">现金</span>
                      <span className="font-semibold text-[var(--text-secondary)]">
                        {summary.costCashRatioPct.toFixed(1)}%
                      </span>
                      <span className="hidden sm:inline text-[var(--text-faint)]">
                        ({formatCurrencyAmount(summary.totalCashValue, summary.displayCurrency)})
                      </span>
                    </span>
                  </div>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)] gap-0.5">
                  {summary.costEquityRatioPct > 0 && (
                    <div
                      className="bg-sky-500/40 transition-all duration-500"
                      style={{ width: `${summary.costEquityRatioPct}%` }}
                      title={`投入股票成本占比 ${summary.costEquityRatioPct.toFixed(1)}%`}
                    />
                  )}
                  {summary.costCashRatioPct > 0 && (
                    <div
                      className="bg-emerald-500/35 transition-all duration-500"
                      style={{ width: `${summary.costCashRatioPct}%` }}
                      title={`初始现金占比 ${summary.costCashRatioPct.toFixed(1)}%`}
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Merged Stock Holdings: Allocation + P&L in one unified row per stock */}
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                <span>股票持仓明细（占比 + 盈亏）</span>
                <span className="tabular-nums text-[var(--text-secondary)]">
                  成本 {summary.costEquityRatioPct.toFixed(1)}% · 现值 {summary.equityRatioPct.toFixed(1)}%
                </span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)]">
                {summary.holdings.map((h, idx) => {
                  const pnlUp = h.nativePnl >= 0;
                  const dayUp = (h.dayChangePct ?? 0) >= 0;
                  const barWidthPct = Math.min(100, Math.max(4, (Math.abs(h.usdPnl) / maxAbsPnl) * 100));
                  const weightDelta = h.weightPct - h.costWeightPct;
                  const isNeutralDelta = Math.abs(weightDelta) < 0.05;
                  const deltaPositive = weightDelta > 0;

                  return (
                    <div key={h.id} className="py-3 first:pt-1 last:pb-0.5 space-y-2">
                      {/* Row 1: Identity + Badges + P&L Amount */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${STOCK_BAR_COLORS[idx % STOCK_BAR_COLORS.length]}`}
                          />
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {h.name}
                          </span>
                          <span className="text-xs font-mono-num text-[var(--text-muted)]">
                            {h.symbol}
                          </span>
                          {h.routeTarget && (
                            <button
                              type="button"
                              onClick={() => onSelectRoute(h.routeTarget!)}
                              title="进入深度看板"
                              className="inline-flex items-center text-[var(--accent)] hover:opacity-80 cursor-pointer"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold border tabular-nums ${
                              pnlUp
                                ? 'bg-rose-500/12 text-rose-500 border-rose-500/25'
                                : 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25'
                            }`}
                          >
                            {pnlUp ? '盈利' : '亏损'} {pnlUp ? '+' : ''}
                            {h.pnlPct.toFixed(2)}%
                          </span>
                          <span
                            className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums border shrink-0 ${
                              isNeutralDelta
                                ? 'bg-[var(--surface-subtle)] text-[var(--text-faint)] border-[var(--border-subtle)]'
                                : deltaPositive
                                  ? 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                  : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                            }`}
                            title="现值占总资产比例相对投入成本占总本金比例的变化（百分点）"
                          >
                            {isNeutralDelta ? '0.0' : `${deltaPositive ? '+' : ''}${weightDelta.toFixed(1)}`}pp
                          </span>
                        </div>

                        <div className="text-right shrink-0 tabular-nums">
                          <div
                            className={`text-sm sm:text-base font-bold ${
                              pnlUp ? 'text-rose-500' : 'text-emerald-500'
                            }`}
                          >
                            {pnlUp ? '+' : ''}
                            {formatCurrencyAmount(h.displayPnl, summary.displayCurrency)}
                          </div>
                          {h.currency !== summary.displayCurrency && (
                            <div className="text-[10px] text-[var(--text-muted)]">
                              原币 {pnlUp ? '+' : ''}
                              {formatCurrencyAmount(h.nativePnl, h.currency)}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Row 2: Shares, Cost -> Price, Day Change, Breakeven */}
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                        <span>
                          {h.shares.toLocaleString('en-US')} 股 · 成本{' '}
                          {formatNativePrice(h.avgCost, h.currency)} → 现价{' '}
                          <strong className="text-[var(--text-secondary)]">
                            {formatNativePrice(h.price, h.currency)}
                          </strong>
                        </span>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                          {h.dayChangePct !== null && (
                            <span className={dayUp ? 'text-rose-500' : 'text-emerald-500'}>
                              今日 {dayUp ? '+' : ''}
                              {h.dayChangePct.toFixed(2)}%
                            </span>
                          )}
                          {h.breakevenGainPct !== null && (
                            <span className="text-[var(--text-secondary)]">
                              回本需涨{' '}
                              <strong className="text-amber-500">
                                +{h.breakevenGainPct.toFixed(1)}%
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Mobile compact amount subtitle */}
                      <div className="sm:hidden flex items-center gap-2 text-[10px] tabular-nums text-[var(--text-faint)]">
                        <span>
                          现值{' '}
                          <strong className="font-medium text-[var(--text-secondary)]">
                            {formatCurrencyAmount(h.displayValue, summary.displayCurrency)}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          成本 {formatCurrencyAmount(h.displayCost, summary.displayCurrency)}
                        </span>
                      </div>

                      {/* Row 3: Allocation Dual Bars (left) + P&L Magnitude Bar (right) */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-5 gap-y-2 items-center pt-0.5">
                        <div className="lg:col-span-7 space-y-1.5">
                          {/* Current value bar */}
                          <div className="flex items-center gap-2">
                            <span className="w-6 text-[10px] font-medium text-[var(--text-secondary)] shrink-0">
                              现值
                            </span>
                            <div className="flex-1 min-w-[36px] h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${STOCK_BAR_COLORS[idx % STOCK_BAR_COLORS.length]} transition-all duration-500`}
                                style={{ width: `${Math.min(100, h.weightPct > 0 ? Math.max(2, h.weightPct) : 0)}%` }}
                              />
                            </div>
                            <span className="hidden sm:inline w-[4.5rem] text-right text-[10px] tabular-nums text-[var(--text-muted)] shrink-0">
                              {formatCurrencyAmount(h.displayValue, summary.displayCurrency)}
                            </span>
                            <span className="w-11 text-right text-[11px] font-bold tabular-nums text-[var(--text-primary)] shrink-0">
                              {h.weightPct.toFixed(1)}%
                            </span>
                            <span className="w-[4.5rem] text-right text-[10px] tabular-nums text-[var(--text-faint)] shrink-0">
                              占股 {h.equityWeightPct.toFixed(1)}%
                            </span>
                          </div>

                          {/* Cost basis bar */}
                          <div className="flex items-center gap-2">
                            <span className="w-6 text-[10px] text-[var(--text-faint)] shrink-0">
                              成本
                            </span>
                            <div className="flex-1 min-w-[36px] h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${STOCK_COST_BAR_COLORS[idx % STOCK_COST_BAR_COLORS.length]} transition-all duration-500`}
                                style={{ width: `${Math.min(100, h.costWeightPct > 0 ? Math.max(2, h.costWeightPct) : 0)}%` }}
                              />
                            </div>
                            <span className="hidden sm:inline w-[4.5rem] text-right text-[10px] tabular-nums text-[var(--text-faint)] shrink-0">
                              {formatCurrencyAmount(h.displayCost, summary.displayCurrency)}
                            </span>
                            <span className="w-11 text-right text-[11px] font-medium tabular-nums text-[var(--text-secondary)] shrink-0">
                              {h.costWeightPct.toFixed(1)}%
                            </span>
                            <span className="w-[4.5rem] text-right text-[10px] tabular-nums text-[var(--text-faint)] shrink-0">
                              占股 {h.costEquityWeightPct.toFixed(1)}%
                            </span>
                          </div>
                        </div>

                        {/* Horizontal P&L Magnitude Bar */}
                        <div className="lg:col-span-5 flex items-center gap-2 lg:flex-col lg:items-stretch lg:gap-1">
                          <div className="hidden lg:flex items-center justify-between text-[10px] tabular-nums text-[var(--text-faint)]">
                            <span>{pnlUp ? '盈利' : '亏损'}体量占比</span>
                            <span className={`font-semibold ${pnlUp ? 'text-rose-500' : 'text-emerald-500'}`}>
                              {h.pnlSharePct.toFixed(0)}%
                            </span>
                          </div>
                          <div className="flex-1 lg:flex-none h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                pnlUp ? 'bg-rose-500/80' : 'bg-emerald-500/80'
                              }`}
                              style={{ width: `${barWidthPct}%` }}
                            />
                          </div>
                          <span className="lg:hidden text-[10px] tabular-nums text-[var(--text-faint)] shrink-0">
                            {pnlUp ? '盈利' : '亏损'}体量占比 {h.pnlSharePct.toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cash Currency Breakdown */}
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                <span>现金币种明细占比</span>
                <span className="tabular-nums text-[var(--text-secondary)]">
                  成本 {summary.costCashRatioPct.toFixed(1)}% · 现值 {summary.cashRatioPct.toFixed(1)}%
                </span>
              </div>

              {summary.cashBreakdown.length === 0 ? (
                <div className="text-xs text-[var(--text-faint)] py-1">暂无可用现金记录</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {summary.cashBreakdown.map((c, idx) => {
                    const weightDelta = c.weightOfTotalPct - c.costWeightOfTotalPct;
                    const isNeutralDelta = Math.abs(weightDelta) < 0.05;

                    return (
                      <div key={c.currency} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${CASH_BAR_COLORS[idx % CASH_BAR_COLORS.length]}`}
                            />
                            <span className="font-semibold text-[var(--text-primary)] truncate">
                              {c.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {formatCurrencyAmount(c.nativeAmount, c.currency)}
                              {c.currency !== summary.displayCurrency && (
                                <span className="text-[var(--text-faint)]">
                                  {' '}
                                  (≈{formatCurrencyAmount(c.displayValue, summary.displayCurrency, true)})
                                </span>
                              )}
                            </span>
                            <span
                              className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums border bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
                              title="因股票市值波动，现金占总资产比例相对初始总本金比例的变化（百分点）"
                            >
                              {isNeutralDelta ? '0.0' : `${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)}`}pp
                            </span>
                          </div>
                        </div>

                        {/* Current value share */}
                        <div className="flex items-center gap-2">
                          <span className="w-6 text-[10px] font-medium text-[var(--text-secondary)] shrink-0">
                            现值
                          </span>
                          <div className="flex-1 min-w-[36px] h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${CASH_BAR_COLORS[idx % CASH_BAR_COLORS.length]} transition-all duration-500`}
                              style={{ width: `${Math.min(100, c.weightOfTotalPct > 0 ? Math.max(2, c.weightOfTotalPct) : 0)}%` }}
                            />
                          </div>
                          <span className="w-11 text-right text-[11px] font-bold tabular-nums text-[var(--text-primary)] shrink-0">
                            {c.weightOfTotalPct.toFixed(1)}%
                          </span>
                          <span className="w-[4.5rem] text-right text-[10px] tabular-nums text-[var(--text-faint)] shrink-0">
                            占现 {c.weightOfCashPct.toFixed(1)}%
                          </span>
                        </div>

                        {/* Cost capital share */}
                        <div className="flex items-center gap-2">
                          <span className="w-6 text-[10px] text-[var(--text-faint)] shrink-0">
                            成本
                          </span>
                          <div className="flex-1 min-w-[36px] h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${CASH_COST_BAR_COLORS[idx % CASH_COST_BAR_COLORS.length]} transition-all duration-500`}
                              style={{ width: `${Math.min(100, c.costWeightOfTotalPct > 0 ? Math.max(2, c.costWeightOfTotalPct) : 0)}%` }}
                            />
                          </div>
                          <span className="w-11 text-right text-[11px] font-medium tabular-nums text-[var(--text-secondary)] shrink-0">
                            {c.costWeightOfTotalPct.toFixed(1)}%
                          </span>
                          <span className="w-[4.5rem] text-right text-[10px] tabular-nums text-[var(--text-faint)] shrink-0">
                            占现 {c.weightOfCashPct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {editorOpen && data && (
        <PortfolioEditorModal
          initial={data.portfolio}
          onClose={() => setEditorOpen(false)}
          onSaved={(nextRes) => {
            setData(nextRes);
            writeSwrCache('swr_portfolio_v1', nextRes);
          }}
        />
      )}
    </section>
  );
}
