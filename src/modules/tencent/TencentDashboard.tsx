import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAutoRefreshSettings, useOnAutoRefresh } from '@/context/AutoRefreshContext';
import { HeaderBar } from './components/HeaderBar';
import { OverviewValuationTab } from './components/OverviewValuationTab';
import { FundamentalsAiTab } from './components/FundamentalsAiTab';
import { ShareholderPortfolioTab } from './components/ShareholderPortfolioTab';
import { DataManagerTab } from './components/DataManagerTab';
import {
  DEFAULT_ASSUMPTIONS,
  DEFAULT_MARKET_SNAPSHOT,
  DEFAULT_QUARTERLY_DATA,
} from './data/tencentData';
import { computeActionSignal, computeTtmMetrics } from './lib/valuation';
import type {
  MarketSnapshot,
  QuarterlyFinancial,
  TabKey,
  ValuationAssumptions,
} from './types/financials';

const STORAGE_KEY = 'tencent_obs_v1';

interface PersistedState {
  market: MarketSnapshot;
  quarters: QuarterlyFinancial[];
  assumptions: ValuationAssumptions;
}

function loadInitialState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        market: DEFAULT_MARKET_SNAPSHOT,
        quarters: DEFAULT_QUARTERLY_DATA,
        assumptions: DEFAULT_ASSUMPTIONS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      market: { ...DEFAULT_MARKET_SNAPSHOT, ...(parsed.market ?? {}) },
      quarters:
        Array.isArray(parsed.quarters) && parsed.quarters.length >= 4
          ? parsed.quarters
          : DEFAULT_QUARTERLY_DATA,
      assumptions: { ...DEFAULT_ASSUMPTIONS, ...(parsed.assumptions ?? {}) },
    };
  } catch {
    return {
      market: DEFAULT_MARKET_SNAPSHOT,
      quarters: DEFAULT_QUARTERLY_DATA,
      assumptions: DEFAULT_ASSUMPTIONS,
    };
  }
}

export function App() {
  const initial = useMemo(() => loadInitialState(), []);
  const [market, setMarket] = useState<MarketSnapshot>(initial.market);
  const [quarters, setQuarters] = useState<QuarterlyFinancial[]>(initial.quarters);
  const [assumptions, setAssumptions] = useState<ValuationAssumptions>(initial.assumptions);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [quoteNotice, setQuoteNotice] = useState<string | null>(null);
  const { resetCountdown } = useAutoRefreshSettings();

  useEffect(() => {
    try {
      const payload: PersistedState = { market, quarters, assumptions };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [market, quarters, assumptions]);

  const ttm = useMemo(() => computeTtmMetrics(quarters), [quarters]);
  const latestQuarter = quarters[quarters.length - 1];
  const actionSignal = useMemo(
    () => computeActionSignal(market, ttm, latestQuarter, assumptions),
    [market, ttm, latestQuarter, assumptions],
  );

  const handleRefreshQuote = useCallback(async (fromManual = false) => {
    if (fromManual) resetCountdown();
    setIsRefreshing(true);
    setQuoteNotice(null);
    try {
      const res = await fetch(`/api/tencent/quote${fromManual ? '?force=1' : ''}`, { cache: 'no-store' });
      const data = (await res.json()) as {
        live?: boolean;
        updatedAt?: string;
        quotes?: {
          priceHkd?: number | null;
          prevCloseHkd?: number | null;
          week52HighHkd?: number | null;
          week52LowHkd?: number | null;
          cnyToHkd?: number | null;
          us10yYieldPct?: number | null;
          hstechLevel?: number | null;
        };
        error?: string | null;
      };

      if (data.live && data.quotes) {
        setMarket((prev) => ({
          ...prev,
          priceHkd: data.quotes?.priceHkd ?? prev.priceHkd,
          prevCloseHkd: data.quotes?.prevCloseHkd ?? prev.prevCloseHkd,
          week52HighHkd: data.quotes?.week52HighHkd ?? prev.week52HighHkd,
          week52LowHkd: data.quotes?.week52LowHkd ?? prev.week52LowHkd,
          cnyToHkd: data.quotes?.cnyToHkd ?? prev.cnyToHkd,
          us10yYieldPct: data.quotes?.us10yYieldPct ?? prev.us10yYieldPct,
          hstechLevel: data.quotes?.hstechLevel ?? prev.hstechLevel,
          asOfDate: `实时同步 ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`,
          isLiveQuote: true,
        }));
        setQuoteNotice('实时行情与宏观汇率已更新');
      } else {
        setQuoteNotice(data.error ?? '未能连接实时行情，保留当前基准快照');
      }
    } catch {
      setQuoteNotice('网络不可用，继续使用本地基准快照');
    } finally {
      setIsRefreshing(false);
    }
  }, [resetCountdown]);

  useEffect(() => {
    if (initial.market.asOfDate === '手动模拟股价' && !initial.market.isLiveQuote) return;
    void handleRefreshQuote(false);
  }, [handleRefreshQuote, initial.market.asOfDate, initial.market.isLiveQuote]);

  useOnAutoRefresh(() => {
    // Skip overwriting if user manually entered a simulated price
    if (market.asOfDate === '手动模拟股价' && !market.isLiveQuote) return;
    void handleRefreshQuote(false);
  });

  const handleAddOrUpdateQuarter = (q: QuarterlyFinancial) => {
    setQuarters((prev) => {
      const idx = prev.findIndex((item) => item.quarter === q.quarter);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = q;
        return next;
      }
      return [...prev, q];
    });
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col">
      <HeaderBar
        market={market}
        latestQuarterLabel={latestQuarter.quarter}
        signal={actionSignal}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onPriceChange={(priceHkd) =>
          setMarket((prev) => ({
            ...prev,
            priceHkd,
            asOfDate: '手动模拟股价',
            isLiveQuote: false,
          }))
        }
        onRefreshQuote={() => handleRefreshQuote(true)}
        isRefreshing={isRefreshing}
        quoteNotice={quoteNotice}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3.5 py-4 sm:px-6 sm:py-5">
        {activeTab === 'overview' && (
          <OverviewValuationTab
            market={market}
            ttm={ttm}
            latestQuarter={latestQuarter}
            assumptions={assumptions}
            onAssumptionsChange={(patch) => setAssumptions((prev) => ({ ...prev, ...patch }))}
            onMarketChange={(patch) => setMarket((prev) => ({ ...prev, ...patch }))}
            onResetAssumptions={() => {
              setAssumptions(DEFAULT_ASSUMPTIONS);
              setMarket((prev) => ({
                ...prev,
                cnyToHkd: DEFAULT_MARKET_SNAPSHOT.cnyToHkd,
                annualBuybackEstHkdYi: DEFAULT_MARKET_SNAPSHOT.annualBuybackEstHkdYi,
              }));
            }}
          />
        )}

        {activeTab === 'fundamentals' && <FundamentalsAiTab quarters={quarters} />}

        {activeTab === 'shareholder' && (
          <ShareholderPortfolioTab
            market={market}
            ttm={ttm}
            quarters={quarters}
            assumptions={assumptions}
          />
        )}

        {activeTab === 'data' && (
          <DataManagerTab
            quarters={quarters}
            onAddOrUpdateQuarter={handleAddOrUpdateQuarter}
            onImportQuarters={setQuarters}
            onResetQuarters={() => setQuarters(DEFAULT_QUARTERLY_DATA)}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 bg-[#080b13] py-3 text-center text-[11px] text-slate-500">
        腾讯估值观察台 · 内置 2025 Q1 – 2026 Q3 公开财报基准 · 仅用于投研数据框架与估值敏感性推演，不构成投资建议
      </footer>
    </div>
  );
}

export default App;
