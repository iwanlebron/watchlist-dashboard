import { Activity, AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import type { SnapshotResponse } from "../types";
import { fmtDateTimeLocal } from "../utils/format";

interface HeaderBarProps {
  data: SnapshotResponse | null;
  refreshing: boolean;
  onRefresh: () => void;
}

export function HeaderBar({ data, refreshing, onRefresh }: HeaderBarProps) {
  const sources = data
    ? [
        { key: "Nasdaq-100", status: data.sourceStatus.nasdaq },
        { key: "Yahoo Quotes", status: data.sourceStatus.yahooQuotes },
        { key: "FRED Rates", status: data.sourceStatus.fred },
        { key: "Top12 Cashflow", status: data.sourceStatus.yahooFundamentals },
      ]
    : [];

  return (
    <header className="border-b border-slate-800/80 bg-[#0b101b]/95">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-400/30 flex items-center justify-center text-cyan-400">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-100">
                  NDX100 估值观察终端
                </h1>
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">
                  Nasdaq-100
                </span>
              </div>
              <p className="text-xs text-slate-400">
                绝对估值 · 成长质量 · 宏观利率 ERP · 结构拥挤度 四维监控
              </p>
            </div>
          </div>

          {data && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/90 border border-cyan-500/30 text-xs text-cyan-200 w-fit">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              <span className="font-medium">{data.signals.overall.actionTag}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {sources.map((s) => (
            <div
              key={s.key}
              title={s.status.note}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] border ${
                s.status.ok
                  ? "bg-emerald-950/30 border-emerald-500/25 text-emerald-300"
                  : "bg-rose-950/30 border-rose-500/30 text-rose-300"
              }`}
            >
              {s.status.ok ? (
                <CheckCircle2 className="w-3 h-3 shrink-0" />
              ) : (
                <AlertTriangle className="w-3 h-3 shrink-0" />
              )}
              <span>{s.key}</span>
            </div>
          ))}

          <div className="text-xs text-slate-400 tabular-nums px-2 border-l border-slate-800">
            <div>数据基准: {data?.asOfDate ?? "--"}</div>
            <div className="text-[11px] text-slate-500">
              刷新: {fmtDateTimeLocal(data?.generatedAt)}
              {data?.meta?.stale ? " (缓存降级)" : ""}
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-cyan-200 border border-cyan-400/30 text-xs font-medium transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "抓取中..." : "立即刷新"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
