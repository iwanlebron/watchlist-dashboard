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

const CASH_BAR_COLORS = ['bg-emerald-500', 'bg-teal-500', 'bg-lime-500'];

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
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as PortfolioApiResponse;
      setData(json);
      writeSwrCache('swr_portfolio_v1', json);
    } catch (err) {
      setError(err instanceof Error ? err.message : '持仓加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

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

          {/* Card 1: Detailed Stock vs Cash Allocation Breakdown */}
          <div className="unified-card rounded-2xl p-4 space-y-4">
            {/* Macro split bar: Stock vs Cash */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <PieChart className="w-4 h-4 text-[var(--accent)]" />
                  <span>股票与现金详细占比</span>
                </div>
                <div className="flex items-center gap-3 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                    <span className="text-[var(--text-muted)]">股票</span>
                    <strong className="text-[var(--text-primary)]">
                      {summary.equityRatioPct.toFixed(1)}%
                    </strong>
                    <span className="hidden sm:inline text-[var(--text-faint)]">
                      ({formatCurrencyAmount(summary.totalEquityValue, summary.displayCurrency)})
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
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
                    title={`股票总仓位 ${summary.equityRatioPct.toFixed(1)}%`}
                  />
                )}
                {summary.cashRatioPct > 0 && (
                  <div
                    className="bg-emerald-500/80 transition-all duration-500"
                    style={{ width: `${summary.cashRatioPct}%` }}
                    title={`现金总储备 ${summary.cashRatioPct.toFixed(1)}%`}
                  />
                )}
              </div>
            </div>

            {/* 2-Column Detailed Breakdown: Equity Holdings + Cash Currencies */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--border-subtle)]">
              {/* Left: Stock Holdings Breakdown */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                  <span>股票持仓明细占比</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    合计 {summary.equityRatioPct.toFixed(1)}%
                  </span>
                </div>

                <div className="space-y-2.5">
                  {summary.holdings.map((h, idx) => (
                    <div key={h.id} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${STOCK_BAR_COLORS[idx % STOCK_BAR_COLORS.length]}`}
                          />
                          <span className="font-semibold text-[var(--text-primary)] truncate">
                            {h.name}
                          </span>
                          <span className="text-[11px] font-mono-num text-[var(--text-faint)]">
                            {h.symbol}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {formatCurrencyAmount(h.displayValue, summary.displayCurrency)}
                          </span>
                          <span className="font-bold text-[var(--text-primary)]">
                            {h.weightPct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${STOCK_BAR_COLORS[idx % STOCK_BAR_COLORS.length]} transition-all duration-500`}
                            style={{ width: `${Math.min(100, Math.max(2, h.weightPct))}%` }}
                          />
                        </div>
                        <span className="text-[10px] tabular-nums text-[var(--text-faint)] w-20 text-right shrink-0">
                          占股票 {h.equityWeightPct.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Cash Currency Breakdown */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
                  <span>现金币种明细占比</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    合计 {summary.cashRatioPct.toFixed(1)}%
                  </span>
                </div>

                {summary.cashBreakdown.length === 0 ? (
                  <div className="text-xs text-[var(--text-faint)] py-2">暂无可用现金记录</div>
                ) : (
                  <div className="space-y-2.5">
                    {summary.cashBreakdown.map((c, idx) => (
                      <div key={c.currency} className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${CASH_BAR_COLORS[idx % CASH_BAR_COLORS.length]}`}
                            />
                            <span className="font-semibold text-[var(--text-primary)] truncate">
                              {c.label}
                            </span>
                          </div>
                          <div className="flex items-baseline gap-2 shrink-0 tabular-nums">
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {formatCurrencyAmount(c.nativeAmount, c.currency)}
                              {c.currency !== summary.displayCurrency && (
                                <span className="text-[var(--text-faint)]">
                                  {' '}
                                  (≈{formatCurrencyAmount(c.displayValue, summary.displayCurrency, true)})
                                </span>
                              )}
                            </span>
                            <span className="font-bold text-[var(--text-primary)]">
                              {c.weightOfTotalPct.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${CASH_BAR_COLORS[idx % CASH_BAR_COLORS.length]} transition-all duration-500`}
                              style={{ width: `${Math.min(100, Math.max(2, c.weightOfTotalPct))}%` }}
                            />
                          </div>
                          <span className="text-[10px] tabular-nums text-[var(--text-faint)] w-20 text-right shrink-0">
                            占现金 {c.weightOfCashPct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card 2: Detailed Profit & Loss Breakdown (Red Up / Green Down) */}
          <div className="unified-card rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                {summary.totalUnrealizedPnl >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-rose-500 shrink-0" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-emerald-500 shrink-0" />
                )}
                <span className="text-xs font-semibold text-[var(--text-primary)]">持仓盈亏明细</span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    summary.totalUnrealizedPnl >= 0
                      ? 'bg-rose-500/12 text-rose-500 border-rose-500/25'
                      : 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25'
                  }`}
                >
                  {summary.totalUnrealizedPnl >= 0 ? '总体盈利' : '总体亏损'}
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

            <div className="divide-y divide-[var(--border-subtle)]">
              {summary.holdings.map((h) => {
                const pnlUp = h.nativePnl >= 0;
                const dayUp = (h.dayChangePct ?? 0) >= 0;
                const barWidthPct = Math.min(100, Math.max(4, (Math.abs(h.usdPnl) / maxAbsPnl) * 100));

                return (
                  <div key={h.id} className="py-3 first:pt-0.5 last:pb-0.5 space-y-2">
                    {/* Row 1: Name + Status Badge + P&L Amount */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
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

                    {/* Row 3: Horizontal P&L Magnitude Bar */}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            pnlUp ? 'bg-rose-500/80' : 'bg-emerald-500/80'
                          }`}
                          style={{ width: `${barWidthPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] tabular-nums text-[var(--text-faint)] shrink-0">
                        {pnlUp ? '盈利' : '亏损'}体量占比 {h.pnlSharePct.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                );
              })}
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
