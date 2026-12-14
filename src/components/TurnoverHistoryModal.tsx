import { useEffect, useMemo, useState } from 'react';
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
import type { MarketTurnoverItem } from './MarketTurnoverSection';

type RangeKey = '7d' | '30d' | '90d' | '1y' | 'all';
type SortMode = 'date_desc' | 'amount_desc';

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string; count: number | null }> = [
  { key: '7d', label: '近 7 日', count: 7 },
  { key: '30d', label: '近 30 日', count: 30 },
  { key: '90d', label: '近 90 日', count: 90 },
  { key: '1y', label: '近 1 年', count: 252 },
  { key: 'all', label: '全部', count: null },
];

const MARKET_COLORS: Record<
  MarketTurnoverItem['id'],
  { solid: string; muted: string; badge: string }
> = {
  cn: {
    solid: '#10b981',
    muted: 'rgba(16, 185, 129, 0.36)',
    badge: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  },
  hk: {
    solid: '#f59e0b',
    muted: 'rgba(245, 158, 11, 0.38)',
    badge: 'bg-amber-500/12 text-amber-500 border-amber-500/25',
  },
  us: {
    solid: '#0ea5e9',
    muted: 'rgba(14, 165, 233, 0.36)',
    badge: 'bg-sky-500/12 text-sky-500 border-sky-500/25',
  },
  crypto: {
    solid: '#8b5cf6',
    muted: 'rgba(139, 92, 246, 0.38)',
    badge: 'bg-violet-500/12 text-violet-400 border-violet-500/25',
  },
};

const STATUS_BADGE_CLASS: Record<MarketTurnoverItem['statusTone'], string> = {
  emerald: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  amber: 'bg-amber-500/12 text-amber-500 border-amber-500/25',
  sky: 'bg-sky-500/12 text-sky-500 border-sky-500/25',
};

function formatAmount(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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

interface EnrichedPoint {
  date: string;
  shortDate: string;
  amount: number;
  dodPct: number | null;
  vsAvgPct: number | null;
  ma5: number | null;
}

interface TurnoverHistoryModalProps {
  markets: MarketTurnoverItem[];
  initialMarketId: MarketTurnoverItem['id'];
  autoSyncSchedule?: string;
  onClose: () => void;
}

export function TurnoverHistoryModal({
  markets,
  initialMarketId,
  autoSyncSchedule,
  onClose,
}: TurnoverHistoryModalProps) {
  const [activeId, setActiveId] = useState<MarketTurnoverItem['id']>(initialMarketId);
  const [range, setRange] = useState<RangeKey>('30d');
  const [sortMode, setSortMode] = useState<SortMode>('date_desc');

  const activeMarket =
    markets.find((m) => m.id === activeId) ?? markets[0];

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const { chartData, tableRows, stats } = useMemo(() => {
    const full = activeMarket.history;
    // Pre-compute accurate DoD % and rolling MA5 against full series before slicing
    const fullWithDod = full.map((pt, idx) => {
      const prev = idx > 0 ? full[idx - 1] : null;
      const dodPct =
        prev && prev.amount > 0
          ? Number((((pt.amount - prev.amount) / prev.amount) * 100).toFixed(2))
          : null;
      const ma5 =
        idx >= 4
          ? Number(
              (
                (full[idx].amount +
                  full[idx - 1].amount +
                  full[idx - 2].amount +
                  full[idx - 3].amount +
                  full[idx - 4].amount) /
                5
              ).toFixed(4),
            )
          : null;
      return { ...pt, dodPct, ma5 };
    });

    const opt = RANGE_OPTIONS.find((o) => o.key === range);
    const sliced =
      opt?.count && fullWithDod.length > opt.count
        ? fullWithDod.slice(-opt.count)
        : fullWithDod;

    if (sliced.length === 0) {
      return {
        chartData: [] as EnrichedPoint[],
        tableRows: [] as EnrichedPoint[],
        stats: null,
      };
    }

    const sum = sliced.reduce((acc, p) => acc + p.amount, 0);
    const avg = sum / sliced.length;

    let maxPt = sliced[0];
    let minPt = sliced[0];
    for (const p of sliced) {
      if (p.amount > maxPt.amount) maxPt = p;
      if (p.amount < minPt.amount) minPt = p;
    }

    const latestPt = sliced[sliced.length - 1];
    const vsAvgPct = avg > 0 ? Number((((latestPt.amount - avg) / avg) * 100).toFixed(2)) : null;

    const belowOrEqual = sliced.filter((p) => p.amount <= latestPt.amount).length;
    const percentile = Math.round((belowOrEqual / sliced.length) * 100);

    const enriched: EnrichedPoint[] = sliced.map((p) => ({
      date: p.date,
      shortDate: p.date.slice(5),
      amount: p.amount,
      dodPct: p.dodPct,
      vsAvgPct: avg > 0 ? Number((((p.amount - avg) / avg) * 100).toFixed(2)) : null,
      ma5: p.ma5,
    }));

    const rows =
      sortMode === 'amount_desc'
        ? [...enriched].sort((a, b) => b.amount - a.amount)
        : [...enriched].reverse();

    return {
      chartData: enriched,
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
  }, [activeMarket.history, range, sortMode]);

  const colors = MARKET_COLORS[activeMarket.id];
  const isUpLatest = (activeMarket.changePct ?? 0) >= 0;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xl">
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[var(--border-subtle)] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center text-xs font-bold shrink-0 ${colors.badge}`}
              >
                {activeMarket.code}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    {activeMarket.name} · 成交额历史明细
                  </h2>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${STATUS_BADGE_CLASS[activeMarket.statusTone]}`}
                  >
                    {activeMarket.statusLabel}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {activeMarket.source} · 已归档 {activeMarket.recordedDays} 个记录日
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

          {/* Market Switcher + Time Range Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
              {markets.map((m) => {
                const isSelected = m.id === activeMarket.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveId(m.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {m.name}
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
          {/* Top Current Summary + Span */}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                {activeMarket.latest ? formatAmount(activeMarket.latest.amount) : '—'}
              </span>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {activeMarket.unit}
              </span>
              {activeMarket.changePct !== null && (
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
                  {activeMarket.changePct.toFixed(2)}%
                </span>
              )}
            </div>

            {stats && (
              <span className="text-[11px] tabular-nums text-[var(--text-faint)]">
                区间 {stats.spanStart} ~ {stats.spanEnd} · 共 {stats.count} 日
              </span>
            )}
          </div>

          {/* 4-Card Range Analytics Strip */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-1">
                <div className="text-[10px] font-medium text-[var(--text-muted)]">区间均值</div>
                <div className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {formatAmount(stats.avg)}
                  <span className="text-[10px] font-normal text-[var(--text-muted)] ml-1">
                    {activeMarket.unit}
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
                  {formatAmount(stats.maxPt.amount)}
                  <span className="text-[10px] font-normal text-[var(--text-muted)] ml-1">
                    {activeMarket.unit}
                  </span>
                </div>
                <div className="text-[10px] tabular-nums text-[var(--text-faint)]">
                  {stats.maxPt.date}
                </div>
              </div>

              <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-1">
                <div className="text-[10px] font-medium text-[var(--text-muted)]">区间谷值</div>
                <div className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {formatAmount(stats.minPt.amount)}
                  <span className="text-[10px] font-normal text-[var(--text-muted)] ml-1">
                    {activeMarket.unit}
                  </span>
                </div>
                <div className="text-[10px] tabular-nums text-[var(--text-faint)]">
                  {stats.minPt.date}
                </div>
              </div>

              <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-3 py-2.5 space-y-1">
                <div className="text-[10px] font-medium text-[var(--text-muted)]">当前水位分位</div>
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
                <div className="text-[10px] text-[var(--text-faint)]">
                  位于所选区间第 {stats.percentile} 百分位
                </div>
              </div>
            </div>
          )}

          {/* Recharts Bar Trend Chart */}
          <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-3.5 space-y-2">
            {chartData.length >= 2 && stats ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-faint)] px-1">
                  <span>成交额趋势与 5 日均线</span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-xs inline-block"
                        style={{ backgroundColor: colors.solid }}
                      />
                      日成交额
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 border-t border-dashed border-[var(--text-muted)] inline-block" />
                      区间均值
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 border-t-2 border-[var(--accent)] inline-block" />
                      5日均线
                    </span>
                  </div>
                </div>
                <div className="h-52 sm:h-56 w-full">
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
                        v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Number(v.toFixed(1)))
                      }
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const pt = payload[0].payload as EnrichedPoint;
                        const dodUp = (pt.dodPct ?? 0) >= 0;
                        const avgUp = (pt.vsAvgPct ?? 0) >= 0;
                        return (
                          <div className="rounded-xl px-3 py-2 text-xs shadow-lg border bg-[var(--chart-tooltip-bg)] border-[var(--chart-tooltip-border)] space-y-1 tabular-nums">
                            <div className="font-semibold text-[var(--text-primary)]">
                              {pt.date}
                            </div>
                            <div className="text-[var(--text-secondary)]">
                              成交额：
                              <span className="font-bold text-[var(--text-primary)] ml-1">
                                {formatAmount(pt.amount)} {activeMarket.unit}
                              </span>
                            </div>
                            {pt.ma5 !== null && (
                              <div className="text-[var(--text-muted)]">
                                5日均线：
                                <span className="font-semibold text-[var(--accent)] ml-1">
                                  {formatAmount(pt.ma5)} {activeMarket.unit}
                                </span>
                              </div>
                            )}
                            {pt.dodPct !== null && (
                              <div className="text-[var(--text-muted)]">
                                较前日：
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
                            {pt.vsAvgPct !== null && (
                              <div className="text-[var(--text-muted)]">
                                较均值：
                                <span
                                  className={`font-semibold ml-1 ${
                                    avgUp ? 'text-rose-500' : 'text-emerald-500'
                                  }`}
                                >
                                  {avgUp ? '+' : ''}
                                  {pt.vsAvgPct.toFixed(1)}%
                                </span>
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
                      strokeOpacity={0.7}
                    />
                    <Bar dataKey="amount" radius={[3, 3, 0, 0]} maxBarSize={26}>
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
                  </ComposedChart>
                </ResponsiveContainer>
                </div>
              </>
            ) : (
              <div className="h-32 flex flex-col items-center justify-center text-center px-4 space-y-1">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  已归档 {activeMarket.recordedDays} 日，趋势柱状图将在积累 2 日后自动呈现
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  后台定时任务每天自动采集写入云端，无需打开网页，明天起即可对比逐日趋势
                </div>
              </div>
            )}
          </div>

          {/* Detailed Daily Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                逐日明细（共 {tableRows.length} 条）
              </div>
              <button
                type="button"
                onClick={() =>
                  setSortMode((m) => (m === 'date_desc' ? 'amount_desc' : 'date_desc'))
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer"
              >
                <ArrowUpDown className="w-3 h-3" />
                <span>{sortMode === 'date_desc' ? '当前：按日期最新' : '当前：按成交额降序'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
              <div className="grid grid-cols-12 gap-2 px-3 py-2 text-[10px] font-semibold text-[var(--text-faint)] bg-[var(--surface-subtle)] border-b border-[var(--border-subtle)]">
                <div className="col-span-3">日期</div>
                <div className="col-span-3 text-right">成交额</div>
                <div className="col-span-2 text-right">较前日</div>
                <div className="col-span-2 text-right">较均值</div>
                <div className="col-span-2 text-right">相对水位</div>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                {tableRows.map((row) => {
                  const dodUp = (row.dodPct ?? 0) >= 0;
                  const avgUp = (row.vsAvgPct ?? 0) >= 0;
                  const barPct =
                    stats && stats.maxPt.amount > 0
                      ? Math.max(8, Math.round((row.amount / stats.maxPt.amount) * 100))
                      : 50;
                  return (
                    <div
                      key={row.date}
                      className="grid grid-cols-12 gap-2 items-center px-3 py-2 text-xs tabular-nums hover:bg-[var(--surface-subtle)] transition"
                    >
                      <div className="col-span-3 text-[var(--text-secondary)] font-medium">
                        {row.date}
                      </div>
                      <div className="col-span-3 text-right font-semibold text-[var(--text-primary)]">
                        {formatAmount(row.amount)}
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
                          : `${dodUp ? '+' : ''}${row.dodPct.toFixed(2)}%`}
                      </div>
                      <div
                        className={`col-span-2 text-right text-[11px] font-medium ${
                          row.vsAvgPct === null
                            ? 'text-[var(--text-faint)]'
                            : avgUp
                              ? 'text-rose-500'
                              : 'text-emerald-500'
                        }`}
                      >
                        {row.vsAvgPct === null
                          ? '—'
                          : `${avgUp ? '+' : ''}${row.vsAvgPct.toFixed(1)}%`}
                      </div>
                      <div className="col-span-2 flex items-center justify-end">
                        <div className="w-full max-w-[68px] h-1.5 rounded-full bg-[var(--surface-hover)] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${barPct}%`, backgroundColor: colors.solid }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Methodology & Auto-Sync Footer */}
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2.5 text-[11px] text-[var(--text-muted)] space-y-1 leading-relaxed">
            <div>{activeMarket.methodology}</div>
            <div className="flex items-center gap-1.5 text-[var(--text-faint)]">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                后台自动归档：{autoSyncSchedule || '每日 08:30 / 16:30 / 23:30 (北京时间)'}，云端无人值守更新
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
