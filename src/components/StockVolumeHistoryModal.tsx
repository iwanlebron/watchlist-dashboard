import { useId, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Clock,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NativeModalDialog } from './NativeModalDialog';
import type { StockVolumeItem } from './MarketTurnoverSection';

type RangeKey = '7d' | '30d' | '90d' | 'ytd' | 'all';
type SortMode = 'date_desc' | 'amount_desc';

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string; count: number | null }> = [
  { key: '7d', label: '近 7 日', count: 7 },
  { key: '30d', label: '近 30 日', count: 30 },
  { key: '90d', label: '近 90 日', count: 90 },
  { key: 'ytd', label: '今年以来', count: null },
  { key: 'all', label: '全部', count: null },
];

const STOCK_COLORS: Record<
  StockVolumeItem['id'],
  { solid: string; muted: string; badge: string }
> = {
  circle: {
    solid: '#0ea5e9',
    muted: 'rgba(14, 165, 233, 0.36)',
    badge: 'bg-sky-500/12 text-sky-500 border-sky-500/25',
  },
  google: {
    solid: '#10b981',
    muted: 'rgba(16, 185, 129, 0.36)',
    badge: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  },
  tencent: {
    solid: '#8b5cf6',
    muted: 'rgba(139, 92, 246, 0.38)',
    badge: 'bg-violet-500/12 text-violet-400 border-violet-500/25',
  },
};

function formatVolume(value: number, digits = 2): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function getRegimeLabel(percentile: number): { label: string; cls: string } {
  if (percentile >= 80) {
    return { label: '显著放量', cls: 'text-rose-500 bg-rose-500/12 border-rose-500/25' };
  }
  if (percentile >= 60) {
    return { label: '温和放量', cls: 'text-amber-500 bg-amber-500/12 border-amber-500/25' };
  }
  if (percentile >= 30) {
    return { label: '常态区间', cls: 'text-sky-500 bg-sky-500/12 border-sky-500/25' };
  }
  return { label: '偏缩量', cls: 'text-emerald-500 bg-emerald-500/12 border-emerald-500/25' };
}

interface EnrichedVolumePoint {
  date: string;
  shortDate: string;
  amount: number;
  dodPct: number | null;
  ma5: number | null;
  ma20: number | null;
  vsMa5Pct: number | null;
  vsMa20Pct: number | null;
}

interface StockVolumeHistoryModalProps {
  stocks: StockVolumeItem[];
  initialStockId: StockVolumeItem['id'];
  autoSyncSchedule?: string;
  onClose: () => void;
}

export function StockVolumeHistoryModal({
  stocks,
  initialStockId,
  autoSyncSchedule,
  onClose,
}: StockVolumeHistoryModalProps) {
  const titleId = useId();
  const [activeId, setActiveId] = useState<StockVolumeItem['id']>(initialStockId);
  const [range, setRange] = useState<RangeKey>('ytd');
  const [sortMode, setSortMode] = useState<SortMode>('date_desc');

  const activeStock = stocks.find((s) => s.id === activeId) ?? stocks[0];

  const { chartData, tableRows, stats } = useMemo(() => {
    const full = activeStock.history;
    const fullEnriched: EnrichedVolumePoint[] = full.map((pt, idx) => {
      const prev = idx > 0 ? full[idx - 1] : null;
      const dodPct =
        prev && prev.amount > 0
          ? Number((((pt.amount - prev.amount) / prev.amount) * 100).toFixed(2))
          : null;

      let ma5: number | null = null;
      if (idx >= 4) {
        let sum5 = 0;
        for (let k = idx - 4; k <= idx; k++) sum5 += full[k].amount;
        ma5 = Number((sum5 / 5).toFixed(4));
      }

      let ma20: number | null = null;
      if (idx >= 19) {
        let sum20 = 0;
        for (let k = idx - 19; k <= idx; k++) sum20 += full[k].amount;
        ma20 = Number((sum20 / 20).toFixed(4));
      }

      const vsMa5Pct =
        ma5 && ma5 > 0 ? Number((((pt.amount - ma5) / ma5) * 100).toFixed(1)) : null;
      const vsMa20Pct =
        ma20 && ma20 > 0 ? Number((((pt.amount - ma20) / ma20) * 100).toFixed(1)) : null;

      return {
        date: pt.date,
        shortDate: pt.date.slice(5),
        amount: pt.amount,
        dodPct,
        ma5,
        ma20,
        vsMa5Pct,
        vsMa20Pct,
      };
    });

    let sliced = fullEnriched;
    if (range === 'ytd') {
      const latestYear =
        fullEnriched.length > 0
          ? fullEnriched[fullEnriched.length - 1].date.slice(0, 4)
          : String(new Date().getUTCFullYear());
      const ytd = fullEnriched.filter((p) => p.date.startsWith(`${latestYear}-`));
      sliced = ytd.length > 0 ? ytd : fullEnriched;
    } else {
      const opt = RANGE_OPTIONS.find((o) => o.key === range);
      if (opt?.count && fullEnriched.length > opt.count) {
        sliced = fullEnriched.slice(-opt.count);
      }
    }

    if (sliced.length === 0) {
      return {
        chartData: [] as EnrichedVolumePoint[],
        tableRows: [] as EnrichedVolumePoint[],
        stats: null,
      };
    }

    const avg = sliced.reduce((acc, p) => acc + p.amount, 0) / sliced.length;
    let maxPt = sliced[0];
    let minPt = sliced[0];
    for (const p of sliced) {
      if (p.amount > maxPt.amount) maxPt = p;
      if (p.amount < minPt.amount) minPt = p;
    }

    const latestPt = sliced[sliced.length - 1];
    const vsAvgPct = avg > 0 ? Number((((latestPt.amount - avg) / avg) * 100).toFixed(1)) : null;
    const belowOrEqual = sliced.filter((p) => p.amount <= latestPt.amount).length;
    const percentile = Math.round((belowOrEqual / sliced.length) * 100);

    const rows =
      sortMode === 'amount_desc'
        ? sliced.toSorted((a, b) => b.amount - a.amount)
        : sliced.toReversed();

    return {
      chartData: sliced,
      tableRows: rows,
      stats: {
        avg,
        maxPt,
        minPt,
        latestPt,
        vsAvgPct,
        percentile,
        regime: getRegimeLabel(percentile),
        spanStart: sliced[0].date,
        spanEnd: latestPt.date,
        count: sliced.length,
      },
    };
  }, [activeStock.history, range, sortMode]);

  const colors = STOCK_COLORS[activeStock.id];
  const isUpLatest = (activeStock.changePct ?? 0) >= 0;

  return (
    <NativeModalDialog
      labelledBy={titleId}
      onClose={onClose}
      panelClassName="sm:max-w-3xl"
    >
      <div className="w-full max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xl">
        {/* Mobile Sheet Grabber */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <div className="w-9 h-1 rounded-full bg-[var(--border-strong)]" />
        </div>

        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 sm:py-4 border-b border-[var(--border-subtle)] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`px-2.5 h-10 rounded-xl border flex items-center justify-center text-xs font-mono-num font-bold shrink-0 ${colors.badge}`}
              >
                {activeStock.symbol}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 id={titleId} className="text-base font-bold text-[var(--text-primary)]">
                    {activeStock.name} · 每日成交量与均线
                  </h1>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                      activeStock.live
                        ? 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25'
                        : 'bg-amber-500/12 text-amber-500 border-amber-500/25'
                    }`}
                  >
                    {activeStock.live ? '已核验' : '历史快照'}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {activeStock.source} · 今年已存 {activeStock.ytdDays} 日（总归档 {activeStock.recordedDays} 日）
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭弹窗"
              className="w-8 h-8 rounded-xl bg-[var(--surface-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Stock Switcher + Time Range Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
              {stocks.map((s) => {
                const isSelected = s.id === activeStock.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveId(s.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
              {RANGE_OPTIONS.map((opt) => {
                const isSelected = range === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setRange(opt.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent)] text-white shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-4">
          {/* Headline */}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {activeStock.latest ? formatVolume(activeStock.latest.amount) : '—'}
              </span>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {activeStock.unit}
              </span>
              {activeStock.changePct !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
                    isUpLatest ? 'text-rose-500' : 'text-emerald-500'
                  }`}
                >
                  {isUpLatest ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {isUpLatest ? '+' : ''}
                  {activeStock.changePct.toFixed(2)}%
                  <span className="text-[11px] font-normal text-[var(--text-faint)] ml-0.5">
                    较前日
                  </span>
                </span>
              )}
            </div>

            {stats && (
              <span className="text-[11px] tabular-nums text-[var(--text-faint)]">
                区间 {stats.spanStart} ~ {stats.spanEnd} · 共 {stats.count} 日
              </span>
            )}
          </div>

          {/* 4-Card Analytics Strip */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-1">
                <div className="text-[10px] font-medium text-[var(--text-muted)]">5日 / 20日均线</div>
                <div className="text-xs font-bold tabular-nums text-[var(--text-primary)] space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[var(--accent)]">MA5</span>
                    <span>{activeStock.avg5 !== null ? formatVolume(activeStock.avg5, 1) : '—'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-amber-500">MA20</span>
                    <span>{activeStock.avg20 !== null ? formatVolume(activeStock.avg20, 1) : '—'}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-1">
                <div className="text-[10px] font-medium text-[var(--text-muted)]">区间日均量</div>
                <div className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {formatVolume(stats.avg, 1)}
                  <span className="text-[10px] font-normal text-[var(--text-muted)] ml-1">
                    {activeStock.unit}
                  </span>
                </div>
                {stats.vsAvgPct !== null && (
                  <div
                    className={`text-[10px] font-semibold tabular-nums ${
                      stats.vsAvgPct >= 0 ? 'text-rose-500' : 'text-emerald-500'
                    }`}
                  >
                    当前较均值 {stats.vsAvgPct >= 0 ? '+' : ''}
                    {stats.vsAvgPct.toFixed(1)}%
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-1">
                <div className="text-[10px] font-medium text-[var(--text-muted)]">区间峰值</div>
                <div className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {formatVolume(stats.maxPt.amount, 1)}
                  <span className="text-[10px] font-normal text-[var(--text-muted)] ml-1">
                    {activeStock.unit}
                  </span>
                </div>
                <div className="text-[10px] tabular-nums text-[var(--text-faint)]">
                  {stats.maxPt.date}
                </div>
              </div>

              <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-1">
                <div className="text-[10px] font-medium text-[var(--text-muted)]">当前量能分位</div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {stats.percentile}%
                  </span>
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border ${stats.regime.cls}`}
                  >
                    {stats.regime.label}
                  </span>
                </div>
                <div className="text-[10px] text-[var(--text-faint)] tabular-nums">
                  谷值 {formatVolume(stats.minPt.amount, 1)} ({stats.minPt.date.slice(5)})
                </div>
              </div>
            </div>
          )}

          {/* Recharts Daily Volume + MA5 + MA20 Composed Chart */}
          <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2">
            {chartData.length >= 2 && stats ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-faint)] px-1">
                  <span>日成交量与 5 日 / 20 日均线（单位：{activeStock.unit}）</span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-xs inline-block"
                        style={{ backgroundColor: colors.solid }}
                      />
                      日成交量
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 border-t-2 border-[var(--accent)] inline-block" />
                      5日均线
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 border-t-2 border-amber-500 inline-block" />
                      20日均线
                    </span>
                  </div>
                </div>
                <div className="h-56 sm:h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={chartData}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--chart-grid)"
                      />
                      <XAxis
                        dataKey="shortDate"
                        tick={{ fontSize: 10, fill: 'var(--chart-axis)' }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={22}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: 'var(--chart-axis)' }}
                        axisLine={false}
                        tickLine={false}
                        width={52}
                        tickFormatter={(v: number) =>
                          v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v))
                        }
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const pt = payload[0].payload as EnrichedVolumePoint;
                          const dodUp = (pt.dodPct ?? 0) >= 0;
                          const ma5Up = (pt.vsMa5Pct ?? 0) >= 0;
                          const ma20Up = (pt.vsMa20Pct ?? 0) >= 0;
                          return (
                            <div className="rounded-xl px-3 py-2 text-xs shadow-lg border bg-[var(--chart-tooltip-bg)] border-[var(--chart-tooltip-border)] space-y-1 tabular-nums">
                              <div className="font-semibold text-[var(--text-primary)]">
                                {pt.date}
                              </div>
                              <div className="text-[var(--text-secondary)]">
                                成交量：
                                <span className="font-bold text-[var(--text-primary)] ml-1">
                                  {formatVolume(pt.amount)} {activeStock.unit}
                                </span>
                              </div>
                              {pt.dodPct !== null && (
                                <div className="text-[var(--text-muted)]">
                                  当日浮动：
                                  <span
                                    className={`font-semibold ml-1 ${
                                      dodUp ? 'text-rose-500' : 'text-emerald-500'
                                    }`}
                                  >
                                    {dodUp ? '+' : ''}
                                    {pt.dodPct.toFixed(2)}%
                                  </span>
                                </div>
                              )}
                              {pt.ma5 !== null && (
                                <div className="text-[var(--text-muted)]">
                                  5日均线：
                                  <span className="font-semibold text-[var(--accent)] ml-1">
                                    {formatVolume(pt.ma5)} {activeStock.unit}
                                  </span>
                                  {pt.vsMa5Pct !== null && (
                                    <span
                                      className={`ml-1.5 text-[11px] ${
                                        ma5Up ? 'text-rose-500' : 'text-emerald-500'
                                      }`}
                                    >
                                      ({ma5Up ? '+' : ''}
                                      {pt.vsMa5Pct.toFixed(1)}%)
                                    </span>
                                  )}
                                </div>
                              )}
                              {pt.ma20 !== null && (
                                <div className="text-[var(--text-muted)]">
                                  20日均线：
                                  <span className="font-semibold text-amber-500 ml-1">
                                    {formatVolume(pt.ma20)} {activeStock.unit}
                                  </span>
                                  {pt.vsMa20Pct !== null && (
                                    <span
                                      className={`ml-1.5 text-[11px] ${
                                        ma20Up ? 'text-rose-500' : 'text-emerald-500'
                                      }`}
                                    >
                                      ({ma20Up ? '+' : ''}
                                      {pt.vsMa20Pct.toFixed(1)}%)
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        }}
                      />
                      <ReferenceLine
                        y={stats.avg}
                        stroke="var(--text-muted)"
                        strokeDasharray="4 4"
                        strokeOpacity={0.6}
                      />
                      <Bar dataKey="amount" radius={[3, 3, 0, 0]} maxBarSize={24}>
                        {chartData.map((entry, idx) => (
                          <Cell
                            key={entry.date}
                            fill={idx === chartData.length - 1 ? colors.solid : colors.muted}
                          />
                        ))}
                      </Bar>
                      <Line
                        type="monotone"
                        dataKey="ma5"
                        stroke="var(--accent)"
                        strokeWidth={1.75}
                        dot={false}
                        activeDot={{ r: 3.5 }}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="ma20"
                        stroke="#f59e0b"
                        strokeWidth={1.6}
                        dot={false}
                        activeDot={{ r: 3 }}
                        connectNulls
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <div className="h-32 flex items-center justify-center text-xs text-[var(--text-muted)]">
                正在同步历史成交量数据…
              </div>
            )}
          </div>

          {/* Detailed Daily Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                逐日明细（共 {tableRows.length} 个交易日）
              </div>
              <button
                type="button"
                onClick={() =>
                  setSortMode((m) => (m === 'date_desc' ? 'amount_desc' : 'date_desc'))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer"
              >
                <ArrowUpDown className="w-3 h-3" />
                <span>{sortMode === 'date_desc' ? '当前：按日期最新' : '当前：按成交量降序'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
              <div className="grid grid-cols-12 gap-2 px-3 py-2 text-[10px] font-semibold text-[var(--text-faint)] bg-[var(--surface-subtle)] border-b border-[var(--border-subtle)]">
                <div className="col-span-3">日期</div>
                <div className="col-span-3 text-right">成交量(万股)</div>
                <div className="col-span-2 text-right">较前日</div>
                <div className="col-span-2 text-right">5日均线</div>
                <div className="col-span-2 text-right">较20日均</div>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                {tableRows.map((row) => {
                  const dodUp = (row.dodPct ?? 0) >= 0;
                  const ma20Up = (row.vsMa20Pct ?? 0) >= 0;
                  return (
                    <div
                      key={row.date}
                      className="grid grid-cols-12 gap-2 items-center px-3 py-2 text-xs tabular-nums hover:bg-[var(--surface-subtle)] transition"
                    >
                      <div className="col-span-3 text-[var(--text-secondary)] font-medium">
                        {row.date}
                      </div>
                      <div className="col-span-3 text-right font-semibold text-[var(--text-primary)]">
                        {formatVolume(row.amount)}
                      </div>
                      <div
                        className={`col-span-2 text-right font-semibold ${
                          row.dodPct === null
                            ? 'text-[var(--text-faint)]'
                            : dodUp
                              ? 'text-rose-500'
                              : 'text-emerald-500'
                        }`}
                      >
                        {row.dodPct === null
                          ? '—'
                          : `${dodUp ? '+' : ''}${row.dodPct.toFixed(1)}%`}
                      </div>
                      <div className="col-span-2 text-right text-[11px] text-[var(--text-secondary)]">
                        {row.ma5 !== null ? formatVolume(row.ma5, 1) : '—'}
                      </div>
                      <div
                        className={`col-span-2 text-right text-[11px] font-semibold ${
                          row.vsMa20Pct === null
                            ? 'text-[var(--text-faint)]'
                            : ma20Up
                              ? 'text-rose-500'
                              : 'text-emerald-500'
                        }`}
                      >
                        {row.vsMa20Pct === null
                          ? '—'
                          : `${ma20Up ? '+' : ''}${row.vsMa20Pct.toFixed(1)}%`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Auto-Sync Footer */}
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5 pb-safe text-[11px] text-[var(--text-muted)] space-y-1 leading-relaxed">
            <div>
              个股每日成交量按交易所原始股数换算（单位：万股），均线基于完整历史序列滚动计算，保证年初首个交易日即具备准确 MA5 / MA20。
            </div>
            <div className="flex items-center gap-1.5 text-[var(--text-faint)]">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                后台自动归档：{autoSyncSchedule || '每日 08:30 / 16:30 / 23:30 (北京时间)'}，云端无人值守更新
              </span>
            </div>
          </div>
        </div>
      </div>
    </NativeModalDialog>
  );
}
