import { useMemo, useState } from 'react';
import { ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import type { StockVolumeItem } from './MarketTurnoverSection';

const BAR_COLORS: Record<StockVolumeItem['id'], { active: string; muted: string }> = {
  circle: { active: '#0ea5e9', muted: 'rgba(14, 165, 233, 0.34)' },
  google: { active: '#10b981', muted: 'rgba(16, 185, 129, 0.34)' },
  tencent: { active: '#8b5cf6', muted: 'rgba(139, 92, 246, 0.36)' },
};

function formatVol(value: number, digits = 1): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatSignedPct(value: number, digits = 1): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(digits)}%`;
}

function getRatioBadge(item: StockVolumeItem): { label: string; cls: string } | null {
  const ratio = item.volumeRatio20 ?? item.volumeRatio5;
  if (ratio === null || !Number.isFinite(ratio)) return null;
  if (ratio >= 1.2) {
    return {
      label: `量比 ${ratio.toFixed(2)}x · 放量`,
      cls: 'bg-rose-500/12 text-rose-500 border-rose-500/25',
    };
  }
  if (ratio < 0.85) {
    return {
      label: `量比 ${ratio.toFixed(2)}x · 缩量`,
      cls: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
    };
  }
  return {
    label: `量比 ${ratio.toFixed(2)}x · 常态`,
    cls: 'bg-sky-500/12 text-sky-500 border-sky-500/25',
  };
}

interface MiniPoint {
  date: string;
  amount: number;
  dodPct: number | null;
  ma5: number | null;
  ma20: number | null;
}

export function WatchlistVolumeStrip({
  item,
  loading,
  onOpenHistory,
}: {
  item: StockVolumeItem | null | undefined;
  loading: boolean;
  onOpenHistory: () => void;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const miniPoints = useMemo<MiniPoint[]>(() => {
    const full = item?.history ?? [];
    if (full.length === 0) return [];
    const startIdx = Math.max(0, full.length - 20);
    const out: MiniPoint[] = [];
    for (let i = startIdx; i < full.length; i++) {
      const pt = full[i];
      const prev = i > 0 ? full[i - 1] : null;
      const dodPct =
        prev && prev.amount > 0
          ? Number((((pt.amount - prev.amount) / prev.amount) * 100).toFixed(1))
          : null;
      let ma5: number | null = null;
      if (i >= 4) {
        let sum = 0;
        for (let k = i - 4; k <= i; k++) sum += full[k].amount;
        ma5 = sum / 5;
      }
      let ma20: number | null = null;
      if (i >= 19) {
        let sum = 0;
        for (let k = i - 19; k <= i; k++) sum += full[k].amount;
        ma20 = sum / 20;
      }
      out.push({ date: pt.date, amount: pt.amount, dodPct, ma5, ma20 });
    }
    return out;
  }, [item?.history]);

  if (!item || !item.latest) {
    return (
      <div className="border-t border-[var(--border-subtle)] pt-2.5 mt-3 text-[11px] text-[var(--text-faint)] flex items-center justify-between">
        <span>{loading ? '正在同步今年以来日成交量与均线…' : '暂未获取日成交量'}</span>
      </div>
    );
  }

  const isUp = (item.changePct ?? 0) >= 0;
  const ratioBadge = getRatioBadge(item);
  const colors = BAR_COLORS[item.id];
  const activePt =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < miniPoints.length
      ? miniPoints[hoveredIdx]
      : null;

  // Compute SVG geometry for bars + MA5 + MA20 lines
  const svgW = 200;
  const svgH = 44;
  const padTop = 4;
  const padBottom = 2;
  const usableH = svgH - padTop - padBottom;

  let maxVal = 0;
  for (const p of miniPoints) {
    if (p.amount > maxVal) maxVal = p.amount;
    if (p.ma5 !== null && p.ma5 > maxVal) maxVal = p.ma5;
    if (p.ma20 !== null && p.ma20 > maxVal) maxVal = p.ma20;
  }
  const safeMax = maxVal > 0 ? maxVal * 1.06 : 1;
  const n = miniPoints.length;
  const step = n > 0 ? svgW / n : svgW;
  const barW = Math.max(2, step * 0.62);

  const yFor = (val: number) => padTop + usableH * (1 - Math.max(0, Math.min(1, val / safeMax)));

  const ma5Polyline = miniPoints
    .map((p, idx) =>
      p.ma5 !== null ? `${(idx * step + step / 2).toFixed(1)},${yFor(p.ma5).toFixed(1)}` : null,
    )
    .filter(Boolean)
    .join(' ');

  const ma20Polyline = miniPoints
    .map((p, idx) =>
      p.ma20 !== null ? `${(idx * step + step / 2).toFixed(1)},${yFor(p.ma20).toFixed(1)}` : null,
    )
    .filter(Boolean)
    .join(' ');

  return (
    <div className="border-t border-[var(--border-subtle)] pt-2.5 mt-3 space-y-2">
      {/* Row 1: Daily Volume + Day-over-Day % + Volume Ratio Badge */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="text-[11px] font-medium text-[var(--text-muted)] shrink-0">日成交量</span>
          <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
            {formatVol(item.latest.amount)}
          </span>
          <span className="text-[10px] text-[var(--text-muted)]">万股</span>
          {item.changePct !== null && (
            <span
              title="当日成交量较上一交易日浮动"
              className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums ${
                isUp ? 'text-rose-500' : 'text-emerald-500'
              }`}
            >
              {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {formatSignedPct(item.changePct, 1)}
            </span>
          )}
        </div>

        {ratioBadge && (
          <span
            className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold border tabular-nums shrink-0 ${ratioBadge.cls}`}
          >
            {ratioBadge.label}
          </span>
        )}
      </div>

      {/* Row 2: MA5 & MA20 Moving Averages + vs MA % */}
      <div className="grid grid-cols-2 gap-1.5 text-[10px] tabular-nums">
        <div className="rounded-lg bg-[var(--surface-subtle)] px-2 py-1 flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 text-[var(--text-muted)] shrink-0">
            <span className="w-2 border-t-2 border-[var(--accent)] inline-block" />
            MA5
          </span>
          <span className="truncate font-semibold text-[var(--text-primary)]">
            {item.avg5 !== null ? `${formatVol(item.avg5)}万` : '—'}
            {item.vsAvg5Pct !== null && (
              <span
                className={`ml-1 font-semibold ${
                  item.vsAvg5Pct >= 0 ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {formatSignedPct(item.vsAvg5Pct, 0)}
              </span>
            )}
          </span>
        </div>

        <div className="rounded-lg bg-[var(--surface-subtle)] px-2 py-1 flex items-center justify-between gap-1">
          <span className="inline-flex items-center gap-1 text-[var(--text-muted)] shrink-0">
            <span className="w-2 border-t-2 border-amber-500 inline-block" />
            MA20
          </span>
          <span className="truncate font-semibold text-[var(--text-primary)]">
            {item.avg20 !== null ? `${formatVol(item.avg20)}万` : '—'}
            {item.vsAvg20Pct !== null && (
              <span
                className={`ml-1 font-semibold ${
                  item.vsAvg20Pct >= 0 ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {formatSignedPct(item.vsAvg20Pct, 0)}
              </span>
            )}
          </span>
        </div>
      </div>

      {/* Row 3: 20-Day Spark-Bars + MA5/MA20 SVG Overlay */}
      {miniPoints.length >= 2 && (
        <div
          className="rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 space-y-1.5"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--text-faint)] tabular-nums">
            {activePt ? (
              <>
                <span className="font-medium text-[var(--text-secondary)]">
                  {activePt.date}
                </span>
                <span className="truncate">
                  <strong className="text-[var(--text-primary)]">
                    {formatVol(activePt.amount)}万
                  </strong>
                  {activePt.dodPct !== null && (
                    <span
                      className={`ml-1 font-semibold ${
                        activePt.dodPct >= 0 ? 'text-rose-500' : 'text-emerald-500'
                      }`}
                    >
                      {formatSignedPct(activePt.dodPct, 1)}
                    </span>
                  )}
                  {activePt.ma5 !== null && (
                    <span className="ml-1 text-[var(--accent)]">
                      均5 {formatVol(activePt.ma5)}万
                    </span>
                  )}
                </span>
              </>
            ) : (
              <>
                <span>近 {miniPoints.length} 日成交量与均线</span>
                <span>
                  {miniPoints[0].date.slice(5)} ~ {miniPoints[miniPoints.length - 1].date.slice(5)}
                </span>
              </>
            )}
          </div>

          <div className="relative h-11 w-full">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              preserveAspectRatio="none"
              className="w-full h-full block overflow-visible"
              aria-hidden="true"
            >
              {miniPoints.map((pt, idx) => {
                const isLatest = idx === miniPoints.length - 1;
                const isHovered = idx === hoveredIdx;
                const y = yFor(pt.amount);
                const h = Math.max(2, svgH - padBottom - y);
                const x = idx * step + (step - barW) / 2;
                return (
                  <rect
                    key={pt.date}
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={1.5}
                    fill={isHovered || (hoveredIdx === null && isLatest) ? colors.active : colors.muted}
                  />
                );
              })}
              {ma20Polyline && (
                <polyline
                  points={ma20Polyline}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="1.4"
                  strokeDasharray="3 2"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {ma5Polyline && (
                <polyline
                  points={ma5Polyline}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1.6"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>

            {/* Interactive Hover/Tap Overlay */}
            <div className="absolute inset-0 flex">
              {miniPoints.map((pt, idx) => (
                <button
                  key={pt.date}
                  type="button"
                  aria-label={`${pt.date}: ${formatVol(pt.amount)}万股`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onFocus={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx === hoveredIdx ? null : idx)}
                  className="flex-1 h-full cursor-pointer focus:outline-none"
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Row 4: Footer with YTD count + Open Full History Modal */}
      <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-faint)] tabular-nums">
        <span className="truncate">
          统计日 {item.latest.date} · 今年已存 {item.ytdDays} 日
        </span>
        <button
          type="button"
          onClick={onOpenHistory}
          className="inline-flex items-center gap-0.5 font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition cursor-pointer shrink-0"
        >
          <span>今年明细</span>
          <ChevronRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
