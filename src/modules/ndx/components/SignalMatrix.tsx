import { Compass } from "lucide-react";
import type { SnapshotResponse } from "../types";
import { signalStyle } from "../utils/format";

interface SignalMatrixProps {
  data: SnapshotResponse;
}

export function SignalMatrix({ data }: SignalMatrixProps) {
  const { overall, dimensions } = data.signals;

  return (
    <section className="space-y-3.5">
      {/* 综合诊断横幅 */}
      <div className="terminal-card rounded-xl p-4 sm:p-5 border-cyan-500/30 bg-gradient-to-r from-slate-900/95 via-[#0f192b] to-slate-900/95">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium text-cyan-300 uppercase tracking-wider">
              <Compass className="w-4 h-4" />
              <span>当前估值周期综合研判</span>
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-100">{overall.headline}</h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-4xl">
              {overall.actionAdvice}
            </p>
          </div>
          <div className="shrink-0 flex flex-col items-start lg:items-end gap-1">
            <span className="text-[11px] text-slate-400">当前纪律信号</span>
            <span className="px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-xs sm:text-sm font-semibold">
              {overall.actionTag}
            </span>
          </div>
        </div>
      </div>

      {/* 四维信号灯卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {dimensions.map((d) => {
          const st = signalStyle(d.status);
          return (
            <div
              key={d.key}
              className={`terminal-card rounded-xl p-4 flex flex-col justify-between gap-3 ${st.border}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${st.dot}`} />
                  <h3 className="text-sm font-semibold text-slate-100">{d.title}</h3>
                </div>
                <span className={`text-[11px] px-2 py-0.5 rounded-full border shrink-0 ${st.badge}`}>
                  {st.label}
                </span>
              </div>

              <div>
                <div className="text-[11px] text-slate-400">{d.metricLabel}</div>
                <div className="text-lg font-bold text-slate-100 tabular-nums mt-0.5">
                  {d.metricValue}
                </div>
                <div className="text-xs font-medium text-slate-300 mt-1">{d.badge}</div>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed border-t border-slate-800/80 pt-2.5">
                {d.summary}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
