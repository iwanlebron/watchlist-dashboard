import { useCallback, useEffect, useRef, useState } from 'react';
import {
  useAutoRefreshSettings,
  useOnAutoRefresh,
  type AutoRefreshIntervalSec,
} from '@/context/AutoRefreshContext';
import { readSwrCache, writeSwrCache } from '@/lib/swrCache';
import type {
  HistoryRange,
  MarketHistoryResponse,
  MarketSnapshotResponse,
} from '../types/dashboard';

export type RefreshIntervalSec = AutoRefreshIntervalSec; // 0 means manual only

export function useLocalStorageState<T>(key: string, defaultValue: T) {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        return JSON.parse(raw) as T;
      }
    } catch {
      // ignore storage errors
    }
    return defaultValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [key, state]);

  return [state, setState] as const;
}

export function useMarketData(_refreshIntervalSec: RefreshIntervalSec, activeRange: HistoryRange) {
  const [snapshot, setSnapshot] = useState<MarketSnapshotResponse | null>(
    () => readSwrCache<MarketSnapshotResponse>('swr_google_snapshot_v1'),
  );
  const [historyByRange, setHistoryByRange] = useState<
    Partial<Record<HistoryRange, MarketHistoryResponse>>
  >(() => {
    const cached5y = readSwrCache<MarketHistoryResponse>('swr_google_hist5y_v1');
    return cached5y ? { '5y': cached5y } : {};
  });
  const [loadingSnapshot, setLoadingSnapshot] = useState(
    () => !readSwrCache<MarketSnapshotResponse>('swr_google_snapshot_v1'),
  );
  const [loadingHistory, setLoadingHistory] = useState(
    () => !readSwrCache<MarketHistoryResponse>('swr_google_hist5y_v1'),
  );
  const [error, setError] = useState<string | null>(null);
  const { resetCountdown } = useAutoRefreshSettings();
  const activeRangeRef = useRef(activeRange);
  activeRangeRef.current = activeRange;
  const inFlightHistoryRef = useRef<Set<HistoryRange>>(new Set());

  const fetchSnapshot = useCallback(async (force = false) => {
    try {
      setLoadingSnapshot(true);
      const res = await fetch(`/api/google/snapshot${force ? '?force=1' : ''}`);
      if (!res.ok) throw new Error(`Snapshot HTTP ${res.status}`);
      const data = (await res.json()) as MarketSnapshotResponse;
      setSnapshot(data);
      writeSwrCache('swr_google_snapshot_v1', data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '行情拉取失败');
    } finally {
      setLoadingSnapshot(false);
    }
  }, []);

  const fetchHistory = useCallback(async (range: HistoryRange, force = false) => {
    if (!force && inFlightHistoryRef.current.has(range)) return;
    inFlightHistoryRef.current.add(range);
    try {
      setLoadingHistory(true);
      const res = await fetch(
        `/api/google/history?range=${range}${force ? '&force=1' : ''}`,
      );
      if (!res.ok) throw new Error(`History HTTP ${res.status}`);
      const data = (await res.json()) as MarketHistoryResponse;
      setHistoryByRange((prev) => ({ ...prev, [range]: data }));
      if (range === '5y') writeSwrCache('swr_google_hist5y_v1', data);
    } catch {
      // keep existing range data if available
    } finally {
      inFlightHistoryRef.current.delete(range);
      setLoadingHistory(false);
    }
  }, []);

  const refreshNow = useCallback(async () => {
    resetCountdown();
    await Promise.all([
      fetchSnapshot(true),
      fetchHistory(activeRangeRef.current, activeRangeRef.current === '1d'),
      activeRangeRef.current !== '5y' ? fetchHistory('5y', false) : Promise.resolve(),
    ]);
  }, [fetchHistory, fetchSnapshot, resetCountdown]);

  // Initial load: fetch snapshot + 5y history (needed for MA200/WMA50/RSI)
  useEffect(() => {
    void fetchSnapshot(false);
    void fetchHistory('5y', false);
  }, [fetchHistory, fetchSnapshot]);

  useEffect(() => {
    if (activeRange === '5y') return;
    if (!historyByRange[activeRange] || activeRange === '1d') {
      void fetchHistory(activeRange, false);
    }
  }, [activeRange, fetchHistory, historyByRange]);

  // Driven by unified global AutoRefreshContext
  useOnAutoRefresh(() => {
    void fetchSnapshot(false);
    if (activeRangeRef.current === '1d') {
      void fetchHistory('1d', false);
    }
  });

  return {
    snapshot,
    history5Y: historyByRange['5y'] ?? null,
    activeHistory: historyByRange[activeRange] ?? null,
    loadingSnapshot,
    loadingHistory,
    error,
    refreshNow,
  };
}
