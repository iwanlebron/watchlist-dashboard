import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  INITIAL_SENTIMENT,
  type SentimentState,
  type WatchlistRoute,
} from './OverviewHub';
import { PortfolioSection } from './PortfolioSection';
import { useAutoRefreshSettings, useOnAutoRefresh } from '../context/AutoRefreshContext';

export function PortfolioPage({ onSelect }: { onSelect: (route: WatchlistRoute) => void }) {
  const [sentiment, setSentiment] = useState<SentimentState>(INITIAL_SENTIMENT);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [lastSynced, setLastSynced] = useState<string>('');
  const { resetCountdown } = useAutoRefreshSettings();

  const fetchSentiment = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/sentiment${force ? '?force=1' : ''}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        setSentiment({
          loading: false,
          usStock: json.usStock ?? INITIAL_SENTIMENT.usStock,
          crypto: json.crypto ?? INITIAL_SENTIMENT.crypto,
          macro: { ...INITIAL_SENTIMENT.macro, ...(json.macro ?? {}) },
        });
      } else {
        setSentiment((prev) => ({ ...prev, loading: false }));
      }
    } catch {
      setSentiment((prev) => ({ ...prev, loading: false }));
    } finally {
      setLastSynced(
        new Date().toLocaleTimeString('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
      );
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchSentiment(false);
  }, [fetchSentiment]);

  useOnAutoRefresh(() => {
    setRefreshNonce((n) => n + 1);
    void fetchSentiment(false);
  });

  return (
    <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 py-4 sm:py-5 space-y-4">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="text-xs font-semibold text-[var(--text-muted)]">
          个人资产 · 持仓与仓位体检
        </div>
        <div className="flex items-center gap-2.5">
          {lastSynced && (
            <span className="text-[11px] text-[var(--text-faint)] tabular-nums">{lastSynced}</span>
          )}
          <button
            type="button"
            onClick={() => {
              resetCountdown();
              setRefreshNonce((n) => n + 1);
              void fetchSentiment(true);
            }}
            disabled={refreshing}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] active:scale-[0.97] transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            <span>刷新</span>
          </button>
        </div>
      </div>

      <PortfolioSection
        refreshNonce={refreshNonce}
        sentiment={sentiment}
        onSelectRoute={onSelect}
      />
    </div>
  );
}
