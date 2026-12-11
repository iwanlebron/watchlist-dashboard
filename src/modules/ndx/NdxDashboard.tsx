import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { ChartsGrid } from "./components/ChartsGrid";
import { HeaderBar } from "./components/HeaderBar";
import { KpiStrip } from "./components/KpiStrip";
import { MethodologyFooter } from "./components/MethodologyFooter";
import { RebalanceCalc } from "./components/RebalanceCalc";
import { SignalMatrix } from "./components/SignalMatrix";
import { TopHoldingsTable } from "./components/TopHoldingsTable";
import type { ChartRange, SnapshotResponse } from "./types";

export default function App() {
  const [data, setData] = useState<SnapshotResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<ChartRange>("1Y");

  const loadSnapshot = useCallback(async (force = false) => {
    try {
      if (force) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const res = await fetch(force ? "/api/ndx/refresh" : "/api/ndx/snapshot", {
        method: force ? "POST" : "GET",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.detail || json?.error || `HTTP ${res.status}`);
      }
      setData(json as SnapshotResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot(false);
  }, [loadSnapshot]);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      <HeaderBar data={data} refreshing={refreshing} onRefresh={() => void loadSnapshot(true)} />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs sm:text-sm text-rose-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">数据加载提示</div>
                <div className="text-rose-300/90 mt-0.5">{error}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadSnapshot(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-xs font-medium shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>重试抓取</span>
            </button>
          </div>
        )}

        {data?.meta?.stale && data.meta.refreshError && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/25 px-4 py-2.5 text-xs text-amber-200">
            实时刷新遇到临时异常（{data.meta.refreshError}），当前展示最近一次本地缓存快照。
          </div>
        )}

        {loading && !data ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="terminal-card rounded-xl h-32 animate-pulse bg-slate-900/60" />
              ))}
            </div>
            <div className="terminal-card rounded-xl h-44 animate-pulse bg-slate-900/60" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="terminal-card rounded-xl h-72 animate-pulse bg-slate-900/60" />
              <div className="terminal-card rounded-xl h-72 animate-pulse bg-slate-900/60" />
            </div>
          </div>
        ) : data ? (
          <>
            <KpiStrip data={data} />
            <SignalMatrix data={data} />
            <RebalanceCalc data={data} />
            <ChartsGrid data={data} range={range} onRangeChange={setRange} />
            <TopHoldingsTable data={data} />
            <MethodologyFooter />
          </>
        ) : null}
      </main>
    </div>
  );
}
