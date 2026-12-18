import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  Flame,
  Gauge,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { FedRateCycleSection, type FedRateApiResponse } from './FedRateCycleSection';
import { IndicatorGuide } from './IndicatorGuide';
import {
  MarketTurnoverSection,
  type StockVolumeItem,
  type TurnoverApiResponse,
} from './MarketTurnoverSection';
import { WatchlistVolumeStrip } from './WatchlistVolumeStrip';
import { useAutoRefreshSettings, useOnAutoRefresh } from '../context/AutoRefreshContext';
import { readSwrCache, writeSwrCache } from '../lib/swrCache';

const StockVolumeHistoryModal = lazy(() =>
  import('./StockVolumeHistoryModal').then((m) => ({ default: m.StockVolumeHistoryModal })),
);

export type WatchlistRoute = 'overview' | 'portfolio' | 'circle' | 'google' | 'tencent';

export interface FearGreedItem {
  value: number | null;
  rating: string;
  labelZh: string;
  prevDay: number | null;
  prevWeek: number | null;
  updatedAt: string | null;
  source: string;
  live: boolean;
}

export interface MacroAnchorItem {
  id: 'us10y' | 'vix' | 'dxy' | 'btc' | 'spx' | 'ndx' | 'hyg' | 'irx' | 'hsi';
  symbol: string;
  label: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
  ma200?: number | null;
  vsMa200Pct?: number | null;
  drawdown52wPct?: number | null;
  spread10y3m?: number | null;
  live: boolean;
}

export interface SentimentState {
  usStock: FearGreedItem;
  crypto: FearGreedItem;
  macro: {
    us10y: MacroAnchorItem;
    vix: MacroAnchorItem;
    dxy: MacroAnchorItem;
    btc: MacroAnchorItem;
    spx: MacroAnchorItem;
    ndx: MacroAnchorItem;
    hyg: MacroAnchorItem;
    irx: MacroAnchorItem;
    hsi: MacroAnchorItem;
  };
  loading: boolean;
}

interface TickerCardState {
  id: 'circle' | 'google' | 'tencent';
  symbol: string;
  name: string;
  currency: string;
  price: number | null;
  changePct: number | null;
  metricLabel: string;
  metricValue: string;
  signalLabel: string;
  signalTone: 'emerald' | 'amber' | 'rose' | 'sky';
}

export const INITIAL_SENTIMENT: SentimentState = {
  loading: true,
  usStock: {
    value: null,
    rating: '',
    labelZh: '同步中',
    prevDay: null,
    prevWeek: null,
    updatedAt: null,
    source: 'CNN',
    live: false,
  },
  crypto: {
    value: null,
    rating: '',
    labelZh: '同步中',
    prevDay: null,
    prevWeek: null,
    updatedAt: null,
    source: 'Crypto',
    live: false,
  },
  macro: {
    us10y: { id: 'us10y', symbol: '^TNX', label: '10Y 美债', price: null, change: null, changePct: null, live: false },
    vix: { id: 'vix', symbol: '^VIX', label: 'VIX 波动率', price: null, change: null, changePct: null, live: false },
    dxy: { id: 'dxy', symbol: 'DX-Y.NYB', label: '美元 DXY', price: null, change: null, changePct: null, live: false },
    btc: { id: 'btc', symbol: 'BTC-USD', label: 'BTC', price: null, change: null, changePct: null, live: false },
    spx: { id: 'spx', symbol: '^GSPC', label: '标普 500', price: null, change: null, changePct: null, ma200: null, vsMa200Pct: null, drawdown52wPct: null, live: false },
    ndx: { id: 'ndx', symbol: '^NDX', label: '纳指 100', price: null, change: null, changePct: null, ma200: null, vsMa200Pct: null, drawdown52wPct: null, live: false },
    hyg: { id: 'hyg', symbol: 'HYG', label: '高收益债 HYG', price: null, change: null, changePct: null, ma200: null, vsMa200Pct: null, drawdown52wPct: null, live: false },
    irx: { id: 'irx', symbol: '^IRX', label: '3M 短债', price: null, change: null, changePct: null, spread10y3m: null, live: false },
    hsi: { id: 'hsi', symbol: '^HSI', label: '恒生指数', price: null, change: null, changePct: null, ma200: null, vsMa200Pct: null, drawdown52wPct: null, live: false },
  },
};

const INITIAL_CARDS: TickerCardState[] = [
  {
    id: 'circle',
    symbol: 'CRCL',
    name: 'Circle',
    currency: '$',
    price: null,
    changePct: null,
    metricLabel: 'USDC 流通',
    metricValue: '—',
    signalLabel: '同步中',
    signalTone: 'sky',
  },
  {
    id: 'google',
    symbol: 'GOOG',
    name: 'Google',
    currency: '$',
    price: null,
    changePct: null,
    metricLabel: '52W回撤',
    metricValue: '—',
    signalLabel: '同步中',
    signalTone: 'sky',
  },
  {
    id: 'tencent',
    symbol: '0700.HK',
    name: '腾讯控股',
    currency: 'HK$',
    price: null,
    changePct: null,
    metricLabel: '52W回撤',
    metricValue: '—',
    signalLabel: '同步中',
    signalTone: 'sky',
  },
];

function toneBadgeClass(tone: TickerCardState['signalTone']) {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25';
    case 'amber':
      return 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25';
    case 'rose':
      return 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25';
    default:
      return 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25';
  }
}

// 红涨绿跌情绪色：低分恐慌(绿/机会) -> 中性(黄) -> 高分贪婪(红/过热)
function sentimentColorClass(value: number | null): { text: string; badge: string } {
  if (value === null) {
    return { text: 'text-[var(--text-muted)]', badge: 'bg-sky-500/12 text-sky-500 border-sky-500/25' };
  }
  if (value < 25) {
    return { text: 'text-emerald-500', badge: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25' };
  }
  if (value < 45) {
    return { text: 'text-teal-500', badge: 'bg-teal-500/12 text-teal-500 border-teal-500/25' };
  }
  if (value <= 55) {
    return { text: 'text-amber-500', badge: 'bg-amber-500/12 text-amber-500 border-amber-500/25' };
  }
  if (value <= 75) {
    return { text: 'text-orange-500', badge: 'bg-orange-500/12 text-orange-500 border-orange-500/25' };
  }
  return { text: 'text-rose-500', badge: 'bg-rose-500/12 text-rose-500 border-rose-500/25' };
}

function CompactSentimentCard({
  title,
  icon: Icon,
  item,
  loading,
}: {
  title: string;
  icon: typeof Gauge;
  item: FearGreedItem;
  loading: boolean;
}) {
  const tone = sentimentColorClass(item.value);
  const clamped = item.value !== null ? Math.max(0, Math.min(100, item.value)) : 0;

  return (
    <div className="unified-card rounded-2xl px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col justify-between gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">{title}</span>
        </div>
        <span
          className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${tone.badge}`}
        >
          {item.labelZh}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className={`text-2xl font-bold tabular-nums leading-none ${tone.text}`}>
          {loading && item.value === null ? '—' : item.value !== null ? item.value : 'N/A'}
        </span>
        <span className="text-[11px] text-[var(--text-muted)] tabular-nums truncate">
          {item.prevDay !== null ? `昨 ${item.prevDay}` : ''}
          {item.prevDay !== null && item.prevWeek !== null ? ' · ' : ''}
          {item.prevWeek !== null ? `周 ${item.prevWeek}` : ''}
        </span>
      </div>

      {/* 绿(恐慌) -> 黄(中性) -> 红(贪婪) */}
      <div className="relative h-1.5 rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500">
        {item.value !== null && (
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[var(--surface-card)] border-2 border-[var(--text-primary)] shadow transition-all duration-500"
            style={{ left: `${clamped}%` }}
          />
        )}
      </div>
    </div>
  );
}

function MacroAnchorCell({ item }: { item: MacroAnchorItem }) {
  const isUp = (item.changePct ?? 0) >= 0;

  let displayValue = '—';
  let displayDelta = '—';
  let tag: string | null = null;
  let tagTone: 'emerald' | 'amber' | 'rose' | 'neutral' = 'neutral';
  let subNote: string | null = null;

  if (item.price !== null) {
    if (item.id === 'us10y') {
      displayValue = `${item.price.toFixed(2)}%`;
      if (item.change !== null) {
        const bps = Math.round(item.change * 100);
        displayDelta = `${bps >= 0 ? '+' : ''}${bps}bp`;
      }
    } else if (item.id === 'irx') {
      displayValue = `${item.price.toFixed(2)}%`;
      if (item.change !== null) {
        const bps = Math.round(item.change * 100);
        displayDelta = `${bps >= 0 ? '+' : ''}${bps}bp`;
      }
      if (item.spread10y3m !== null && item.spread10y3m !== undefined) {
        tag = item.spread10y3m < 0 ? `倒挂 ${item.spread10y3m.toFixed(2)}%` : `利差 +${item.spread10y3m.toFixed(2)}%`;
        tagTone = item.spread10y3m < 0 ? 'emerald' : item.spread10y3m < 0.5 ? 'amber' : 'neutral';
        subNote = '10Y-3M 利率曲线';
      }
    } else if (item.id === 'vix') {
      displayValue = item.price.toFixed(2);
      if (item.changePct !== null) {
        displayDelta = `${isUp ? '+' : ''}${item.changePct.toFixed(1)}%`;
      }
      tag = item.price >= 25 ? '高波' : item.price < 15 ? '安逸' : '常态';
      tagTone = item.price >= 25 ? 'emerald' : item.price < 15 ? 'rose' : 'neutral';
    } else if (item.id === 'dxy') {
      displayValue = item.price.toFixed(2);
      if (item.changePct !== null) {
        displayDelta = `${isUp ? '+' : ''}${item.changePct.toFixed(2)}%`;
      }
    } else if (item.id === 'btc') {
      displayValue = `$${Math.round(item.price).toLocaleString('en-US')}`;
      if (item.changePct !== null) {
        displayDelta = `${isUp ? '+' : ''}${item.changePct.toFixed(2)}%`;
      }
    } else if (item.id === 'spx') {
      displayValue = Math.round(item.price).toLocaleString('en-US');
      if (item.changePct !== null) {
        displayDelta = `${isUp ? '+' : ''}${item.changePct.toFixed(2)}%`;
      }
      if (item.vsMa200Pct !== null && item.vsMa200Pct !== undefined) {
        tag = `MA200 ${item.vsMa200Pct >= 0 ? '+' : ''}${item.vsMa200Pct.toFixed(1)}%`;
        tagTone = item.vsMa200Pct < 0 ? 'emerald' : 'rose';
      }
      if (item.drawdown52wPct !== null && item.drawdown52wPct !== undefined) {
        subNote = `52W回撤 ${item.drawdown52wPct.toFixed(1)}%`;
      }
    } else if (item.id === 'ndx') {
      displayValue = Math.round(item.price).toLocaleString('en-US');
      if (item.changePct !== null) {
        displayDelta = `${isUp ? '+' : ''}${item.changePct.toFixed(2)}%`;
      }
      if (item.drawdown52wPct !== null && item.drawdown52wPct !== undefined) {
        tag = `回撤 ${item.drawdown52wPct.toFixed(1)}%`;
        tagTone = item.drawdown52wPct <= -20 ? 'emerald' : item.drawdown52wPct <= -10 ? 'amber' : 'neutral';
      }
      if (item.vsMa200Pct !== null && item.vsMa200Pct !== undefined) {
        subNote = `MA200 ${item.vsMa200Pct >= 0 ? '+' : ''}${item.vsMa200Pct.toFixed(1)}%`;
      }
    } else if (item.id === 'hyg') {
      displayValue = `$${item.price.toFixed(2)}`;
      if (item.changePct !== null) {
        displayDelta = `${isUp ? '+' : ''}${item.changePct.toFixed(2)}%`;
      }
      if (item.vsMa200Pct !== null && item.vsMa200Pct !== undefined) {
        tag = item.vsMa200Pct < -3 ? '信用承压' : item.vsMa200Pct < 0 ? '偏紧' : '宽松';
        tagTone = item.vsMa200Pct < -3 ? 'emerald' : item.vsMa200Pct < 0 ? 'amber' : 'neutral';
        subNote = `MA200 ${item.vsMa200Pct >= 0 ? '+' : ''}${item.vsMa200Pct.toFixed(1)}%`;
      }
    }
  }

  const tagClass =
    tagTone === 'emerald'
      ? 'bg-emerald-500/12 text-emerald-500'
      : tagTone === 'amber'
        ? 'bg-amber-500/12 text-amber-500'
        : tagTone === 'rose'
          ? 'bg-rose-500/12 text-rose-500'
          : 'bg-[var(--surface-subtle)] text-[var(--text-muted)]';

  return (
    <div className="unified-card rounded-xl px-3 py-2.5 flex flex-col justify-between gap-1">
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[11px] font-medium text-[var(--text-muted)] truncate">{item.label}</span>
        {tag && (
          <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full tabular-nums shrink-0 ${tagClass}`}>
            {tag}
          </span>
        )}
      </div>
      <div className="flex items-baseline justify-between gap-1.5">
        <span className="text-sm sm:text-base font-bold tabular-nums text-[var(--text-primary)]">
          {displayValue}
        </span>
        <span
          className={`text-[11px] font-semibold tabular-nums ${
            item.price === null
              ? 'text-[var(--text-faint)]'
              : isUp
                ? 'text-rose-500'
                : 'text-emerald-500'
          }`}
        >
          {displayDelta}
        </span>
      </div>
      {subNote && (
        <div className="text-[10px] tabular-nums text-[var(--text-faint)] truncate">{subNote}</div>
      )}
    </div>
  );
}

export function OverviewHub({ onSelect }: { onSelect: (route: WatchlistRoute) => void }) {
  const [cards, setCards] = useState<TickerCardState[]>(
    () => readSwrCache<TickerCardState[]>('swr_overview_cards_v1') ?? INITIAL_CARDS,
  );
  const [sentiment, setSentiment] = useState<SentimentState>(() => {
    const cached = readSwrCache<SentimentState>('swr_overview_sentiment_v1');
    return cached
      ? {
          ...INITIAL_SENTIMENT,
          ...cached,
          macro: { ...INITIAL_SENTIMENT.macro, ...(cached.macro ?? {}) },
          loading: false,
        }
      : INITIAL_SENTIMENT;
  });
  const [fedRate, setFedRate] = useState<FedRateApiResponse | null>(
    () => readSwrCache<FedRateApiResponse>('swr_overview_fed_v1'),
  );
  const [fedRateLoading, setFedRateLoading] = useState<boolean>(
    () => !readSwrCache<FedRateApiResponse>('swr_overview_fed_v1'),
  );
  const [turnover, setTurnover] = useState<TurnoverApiResponse | null>(
    () => readSwrCache<TurnoverApiResponse>('swr_overview_turnover_v1'),
  );
  const [turnoverLoading, setTurnoverLoading] = useState<boolean>(
    () => !readSwrCache<TurnoverApiResponse>('swr_overview_turnover_v1'),
  );
  const [volumeModalStockId, setVolumeModalStockId] = useState<StockVolumeItem['id'] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState<string>('');
  const { resetCountdown } = useAutoRefreshSettings();

  const updateCardsAndCache = useCallback((updater: (prev: TickerCardState[]) => TickerCardState[]) => {
    setCards((prev) => {
      const next = updater(prev);
      writeSwrCache('swr_overview_cards_v1', next);
      return next;
    });
  }, []);

  const fetchAllSummary = useCallback(async (force = false) => {
    setRefreshing(true);

    const pSentiment = fetch(`/api/sentiment${force ? '?force=1' : ''}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((val) => {
        if (val) {
          const next: SentimentState = {
            loading: false,
            usStock: val.usStock ?? INITIAL_SENTIMENT.usStock,
            crypto: val.crypto ?? INITIAL_SENTIMENT.crypto,
            macro: { ...INITIAL_SENTIMENT.macro, ...(val.macro ?? {}) },
          };
          setSentiment(next);
          writeSwrCache('swr_overview_sentiment_v1', next);
        } else {
          setSentiment((prev) => ({ ...prev, loading: false }));
        }
      })
      .catch(() => {
        setSentiment((prev) => ({ ...prev, loading: false }));
      });

    const pFed = fetch(`/api/fed${force ? '?force=1' : ''}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((val: FedRateApiResponse | null) => {
        if (val?.targetRangeText) {
          setFedRate(val);
          writeSwrCache('swr_overview_fed_v1', val);
        }
        setFedRateLoading(false);
      })
      .catch(() => {
        setFedRateLoading(false);
      });

    const pTurnover = fetch(`/api/turnover${force ? '?force=1' : ''}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((val: TurnoverApiResponse | null) => {
        if (val?.markets) {
          setTurnover(val);
          writeSwrCache('swr_overview_turnover_v1', val);
        }
        setTurnoverLoading(false);
      })
      .catch(() => {
        setTurnoverLoading(false);
      });

    const pCircleMarket = fetch(`/api/circle/market?lite=1${force ? '&force=1' : ''}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (!m?.quote) return;
        updateCardsAndCache((prev) =>
          prev.map((card) =>
            card.id === 'circle'
              ? {
                  ...card,
                  price: m.quote.price ?? null,
                  changePct: m.quote.changePct ?? null,
                  signalLabel: m.source === 'live' ? '实时' : '快照',
                  signalTone: m.source === 'live' ? 'emerald' : 'amber',
                }
              : card,
          ),
        );
      })
      .catch(() => {});

    const pCircleStable = fetch('/api/circle/stablecoins?lite=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        const usdcB = s?.usdc?.currentB;
        if (typeof usdcB !== 'number') return;
        updateCardsAndCache((prev) =>
          prev.map((card) =>
            card.id === 'circle'
              ? {
                  ...card,
                  metricLabel: 'USDC 流通',
                  metricValue: `$${usdcB.toFixed(1)}B`,
                }
              : card,
          ),
        );
      })
      .catch(() => {});

    const pGoogle = fetch(`/api/google/snapshot?lite=1${force ? '&force=1' : ''}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((g) => {
        const q = g?.goog ?? g?.googl;
        if (!q) return;
        const dd52w =
          typeof q.price === 'number' && typeof q.fiftyTwoWeekHigh === 'number' && q.fiftyTwoWeekHigh > 0
            ? ((q.price - q.fiftyTwoWeekHigh) / q.fiftyTwoWeekHigh) * 100
            : null;
        updateCardsAndCache((prev) =>
          prev.map((card) =>
            card.id === 'google'
              ? {
                  ...card,
                  price: q.price ?? null,
                  changePct: q.changePercent ?? null,
                  metricLabel: '52W回撤',
                  metricValue:
                    dd52w !== null ? (dd52w >= -0.5 ? '贴近新高' : `${dd52w.toFixed(1)}%`) : '—',
                  signalLabel: g.sourceStatus === 'fallback' ? '快照' : '实时',
                  signalTone: g.sourceStatus === 'fallback' ? 'amber' : 'emerald',
                }
              : card,
          ),
        );
      })
      .catch(() => {});

    const pTencent = fetch(`/api/tencent/quote?lite=1${force ? '&force=1' : ''}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((t) => {
        const price = typeof t?.quotes?.priceHkd === 'number' ? t.quotes.priceHkd : null;
        const prevClose = t?.quotes?.prevCloseHkd;
        const chgPct =
          typeof t?.quotes?.changePct === 'number'
            ? t.quotes.changePct
            : typeof price === 'number' && typeof prevClose === 'number' && prevClose > 0
              ? Number((((price - prevClose) / prevClose) * 100).toFixed(2))
              : null;
        const high52w = t?.quotes?.week52HighHkd;
        const dd52w =
          typeof price === 'number' && typeof high52w === 'number' && high52w > 0
            ? ((price - high52w) / high52w) * 100
            : null;
        updateCardsAndCache((prev) =>
          prev.map((card) =>
            card.id === 'tencent'
              ? {
                  ...card,
                  price: price ?? card.price,
                  changePct: chgPct ?? (price !== null ? null : card.changePct),
                  metricLabel: dd52w !== null ? '52W回撤' : card.metricLabel,
                  metricValue:
                    dd52w !== null
                      ? dd52w >= -0.5
                        ? '贴近新高'
                        : `${dd52w.toFixed(1)}%`
                      : card.metricValue,
                  signalLabel: t?.live ? '实时' : '快照',
                  signalTone: t?.live ? 'emerald' : 'amber',
                }
              : card,
          ),
        );
      })
      .catch(() => {});

    await Promise.allSettled([
      pSentiment,
      pFed,
      pTurnover,
      pCircleMarket,
      pCircleStable,
      pGoogle,
      pTencent,
    ]);

    setLastSynced(
      new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
    );
    setRefreshing(false);
  }, [updateCardsAndCache]);

  useEffect(() => {
    void fetchAllSummary(false);
  }, [fetchAllSummary]);

  useOnAutoRefresh(() => {
    void fetchAllSummary(false);
  });

  return (
    <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 py-4 sm:py-5 space-y-4">
      <h1 className="visually-hidden">自选投研终端总览</h1>
      {/* Compact top status strip */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-xs font-semibold text-[var(--text-muted)]">
          市场情绪 · 宏观风向
        </h2>
        <div className="flex items-center gap-2.5">
          {lastSynced && (
            <span className="text-[11px] text-[var(--text-faint)] tabular-nums">{lastSynced}</span>
          )}
          <button
            type="button"
            onClick={() => {
              resetCountdown();
              void fetchAllSummary(true);
            }}
            disabled={refreshing}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            <span>刷新</span>
          </button>
        </div>
      </div>

      {/* Layer 1: Compact 2-col Sentiment Row */}
      <section className="grid grid-cols-2 gap-3">
        <CompactSentimentCard
          title="美股情绪"
          icon={Gauge}
          item={sentiment.usStock}
          loading={sentiment.loading}
        />
        <CompactSentimentCard
          title="加密情绪"
          icon={Flame}
          item={sentiment.crypto}
          loading={sentiment.loading}
        />
      </section>

      {/* Layer 2: Compact 8-cell Macro & Cycle Strip (2x4 on mobile, 4x2 on desktop) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <MacroAnchorCell item={sentiment.macro.us10y} />
        <MacroAnchorCell item={sentiment.macro.vix} />
        <MacroAnchorCell item={sentiment.macro.dxy} />
        <MacroAnchorCell item={sentiment.macro.btc} />
        <MacroAnchorCell item={sentiment.macro.spx} />
        <MacroAnchorCell item={sentiment.macro.ndx} />
        <MacroAnchorCell item={sentiment.macro.hyg} />
        <MacroAnchorCell item={sentiment.macro.irx} />
      </section>

      {/* Layer 2.5: Independent Federal Reserve Policy Rate & Cycle Section */}
      <FedRateCycleSection data={fedRate} loading={fedRateLoading} />

      {/* Watchlist Section Header */}
      <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
        <h2 className="text-xs font-semibold text-[var(--text-muted)]">
          自选标的（点击行情查看详情）
        </h2>
        <span className="text-[11px] text-[var(--text-faint)]">
          今年日成交量与均线 · 后台每日自动更新
        </span>
      </div>

      {/* Layer 3: 3 Clean Watchlist Cards (Red Up / Green Down) + Daily Volume & MA */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {cards.map((card) => {
          const isUp = (card.changePct ?? 0) >= 0;
          const stockVolume = turnover?.stocks?.[card.id] ?? null;
          return (
            <div
              key={card.id}
              className="unified-card unified-card-hover rounded-2xl px-4 py-3.5 flex flex-col justify-between transition"
            >
              <button
                type="button"
                onClick={() => onSelect(card.id)}
                className="w-full text-left flex items-center justify-between gap-3 group cursor-pointer active:scale-[0.99] transition"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-[var(--text-primary)]">{card.name}</span>
                    <span className="text-xs font-mono-num font-semibold text-[var(--text-muted)]">
                      {card.symbol}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium border ${toneBadgeClass(card.signalTone)}`}
                    >
                      {card.signalLabel}
                    </span>
                    {card.metricLabel && (
                      <span className="tabular-nums truncate">
                        {card.metricLabel} {card.metricValue}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right">
                    <div className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                      {card.price !== null
                        ? `${card.currency}${card.price.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        : '—'}
                    </div>
                    {card.changePct !== null ? (
                      <div
                        className={`inline-flex items-center justify-end gap-0.5 text-xs font-semibold tabular-nums ${
                          isUp ? 'text-rose-500' : 'text-emerald-500'
                        }`}
                      >
                        {isUp ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : (
                          <TrendingDown className="w-3 h-3" />
                        )}
                        {isUp ? '+' : ''}
                        {card.changePct.toFixed(2)}%
                      </div>
                    ) : (
                      <div className="text-xs text-[var(--text-faint)]">—</div>
                    )}
                  </div>

                  <ChevronRight className="w-4 h-4 text-[var(--text-faint)] group-hover:text-[var(--accent)] group-hover:translate-x-0.5 transition" />
                </div>
              </button>

              <WatchlistVolumeStrip
                item={stockVolume}
                loading={turnoverLoading}
                onOpenHistory={() => setVolumeModalStockId(card.id)}
              />
            </div>
          );
        })}
      </section>

      {volumeModalStockId && turnover?.stocks && (
        <Suspense fallback={null}>
          <StockVolumeHistoryModal
            stocks={[turnover.stocks.circle, turnover.stocks.google, turnover.stocks.tencent]}
            initialStockId={volumeModalStockId}
            autoSyncSchedule={turnover.autoSyncSchedule}
            onClose={() => setVolumeModalStockId(null)}
          />
        </Suspense>
      )}

      {/* Layer 3.5: Market Daily Turnover (HK / US / Crypto) */}
      <div className="defer-below-fold">
        <MarketTurnoverSection data={turnover} loading={turnoverLoading} />
      </div>

      {/* Layer 4: Indicator Quick Reference */}
      <div className="defer-below-fold">
        <IndicatorGuide
          usStock={sentiment.usStock}
          crypto={sentiment.crypto}
          macro={sentiment.macro}
          loading={sentiment.loading}
        />
      </div>
    </div>
  );
}
