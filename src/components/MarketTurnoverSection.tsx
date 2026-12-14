import { useState } from 'react';
import { ChevronDown, ChevronUp, TrendingDown, TrendingUp } from 'lucide-react';

export interface TurnoverPoint {
  date: string;
  amount: number;
}

export interface MarketTurnoverItem {
  id: 'cn' | 'hk' | 'us' | 'crypto';
  code: 'CN' | 'HK' | 'US' | 'CR';
  name: string;
  subtitle: string;
  unit: '万亿人民币' | '亿港元' | '亿美元';
  metricLabel: '日成交额' | '24H 成交额';
  latest: TurnoverPoint | null;
  previous: TurnoverPoint | null;
  changePct: number | null;
  changeBasis: 'prev_record' | 'rolling_24h' | 'none';
  avg5: number | null;
  history: TurnoverPoint[];
  recordedDays: number;
  statusLabel: string;
  statusTone: 'emerald' | 'amber' | 'sky';
  methodology: string;
  source: string;
  live: boolean;
}

export interface TurnoverApiResponse {
  fetchedAt: string;
  storageDriver: 'upstash' | 'blob' | 'local';
  markets: {
    cn?: MarketTurnoverItem;
    hk: MarketTurnoverItem;
    us: MarketTurnoverItem;
    crypto: MarketTurnoverItem;
  };
}

const CODE_BADGE_CLASS: Record<MarketTurnoverItem['id'], string> = {
  cn: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  hk: 'bg-amber-500/12 text-amber-500 border-amber-500/25',
  us: 'bg-sky-500/12 text-sky-500 border-sky-500/25',
  crypto: 'bg-violet-500/12 text-violet-400 border-violet-500/25',
};

const BAR_ACTIVE_CLASS: Record<MarketTurnoverItem['id'], string> = {
  cn: 'bg-emerald-500',
  hk: 'bg-amber-500',
  us: 'bg-sky-500',
  crypto: 'bg-violet-500',
};

const BAR_MUTED_CLASS: Record<MarketTurnoverItem['id'], string> = {
  cn: 'bg-emerald-500/35 hover:bg-emerald-500/75',
  hk: 'bg-amber-500/35 hover:bg-amber-500/75',
  us: 'bg-sky-500/35 hover:bg-sky-500/75',
  crypto: 'bg-violet-500/35 hover:bg-violet-500/75',
};

const STATUS_BADGE_CLASS: Record<MarketTurnoverItem['statusTone'], string> = {
  emerald: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  amber: 'bg-amber-500/12 text-amber-500 border-amber-500/25',
  sky: 'bg-sky-500/12 text-sky-500 border-sky-500/25',
};

const PLACEHOLDER_MARKETS: MarketTurnoverItem[] = [
  {
    id: 'cn',
    code: 'CN',
    name: 'A股',
    subtitle: 'MAINLAND CHINA',
    unit: '万亿人民币',
    metricLabel: '日成交额',
    latest: null,
    previous: null,
    changePct: null,
    changeBasis: 'none',
    avg5: null,
    history: [],
    recordedDays: 0,
    statusLabel: '同步中',
    statusTone: 'amber',
    methodology: '沪、深、京三市股票成交额合计（上交所 + 深交所 + 北证，东方财富日频口径）；人民币口径，按 A 股交易日',
    source: '沪深京三市',
    live: false,
  },
  {
    id: 'hk',
    code: 'HK',
    name: '港股',
    subtitle: 'HONG KONG',
    unit: '亿港元',
    metricLabel: '日成交额',
    latest: null,
    previous: null,
    changePct: null,
    changeBasis: 'none',
    avg5: null,
    history: [],
    recordedDays: 0,
    statusLabel: '同步中',
    statusTone: 'amber',
    methodology: '港交所主板全市场成交额，包含股票、ETF、权证、牛熊证等证券；港元口径，按香港交易日',
    source: '港交所大市',
    live: false,
  },
  {
    id: 'us',
    code: 'US',
    name: '美股',
    subtitle: 'UNITED STATES',
    unit: '亿美元',
    metricLabel: '日成交额',
    latest: null,
    previous: null,
    changePct: null,
    changeBasis: 'none',
    avg5: null,
    history: [],
    recordedDays: 0,
    statusLabel: '同步中',
    statusTone: 'amber',
    methodology: '全美现金证券市场：各交易所及 FINRA TRF 汇总（Cboe 官方日频统计），含股票与 ETP，不含期权期货',
    source: 'Cboe 全美汇总',
    live: false,
  },
  {
    id: 'crypto',
    code: 'CR',
    name: '加密',
    subtitle: 'CRYPTO GLOBAL',
    unit: '亿美元',
    metricLabel: '24H 成交额',
    latest: null,
    previous: null,
    changePct: null,
    changeBasis: 'none',
    avg5: null,
    history: [],
    recordedDays: 0,
    statusLabel: '同步中',
    statusTone: 'sky',
    methodology: '全球加密货币市场 24H 总成交额（全网现货与聚合市场汇总）；美元口径，每日自动归档至云端',
    source: '全球加密汇总',
    live: false,
  },
];

function formatAmount(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function TurnoverCard({
  item,
  loading,
}: {
  item: MarketTurnoverItem;
  loading: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  const recentBars = item.history.slice(-14);
  const maxBar = recentBars.reduce((m, pt) => Math.max(m, pt.amount), 0);
  const minBar = recentBars.reduce((m, pt) => Math.min(m, pt.amount), Infinity);
  const activePoint =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < recentBars.length
      ? recentBars[hoveredIdx]
      : null;

  const isUp = (item.changePct ?? 0) >= 0;
  const changeHint =
    item.changeBasis === 'prev_record'
      ? '较上一条同口径记录'
      : item.changeBasis === 'rolling_24h'
        ? '较前 24H · 今日起逐日归档'
        : '暂无前值对比';

  // Descending rows with DoD % for expandable history table
  const historyRows = [...item.history]
    .reverse()
    .slice(0, 15)
    .map((pt, revIdx, arr) => {
      const prevPt = arr[revIdx + 1] ?? null;
      const pct =
        prevPt && prevPt.amount > 0
          ? Number((((pt.amount - prevPt.amount) / prevPt.amount) * 100).toFixed(2))
          : null;
      return { ...pt, pct };
    });

  return (
    <div className="unified-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5">
      <div className="space-y-3">
        {/* Top Row: Badge + Name + Status Pill */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center text-xs font-bold tracking-tight shrink-0 ${CODE_BADGE_CLASS[item.id]}`}
            >
              {item.code}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--text-primary)] leading-tight truncate">
                {item.name}
              </div>
              <div className="text-[10px] font-semibold tracking-wider text-[var(--text-faint)] mt-0.5 truncate">
                {item.subtitle}
              </div>
            </div>
          </div>

          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0 ${STATUS_BADGE_CLASS[item.statusTone]}`}
          >
            {loading && !item.latest ? '同步中' : item.statusLabel}
          </span>
        </div>

        {/* Main Turnover Figure */}
        <div>
          <div className="text-[11px] font-medium text-[var(--text-muted)]">
            {item.metricLabel}
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl sm:text-[26px] font-bold tracking-tight tabular-nums text-[var(--text-primary)] leading-none">
              {item.latest ? formatAmount(item.latest.amount) : '—'}
            </span>
            <span className="text-xs font-medium text-[var(--text-muted)]">{item.unit}</span>
          </div>

          {/* Change vs Previous */}
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            {item.changePct !== null ? (
              <>
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                    isUp ? 'text-rose-500' : 'text-emerald-500'
                  }`}
                >
                  {isUp ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" />
                  )}
                  {isUp ? '+' : ''}
                  {item.changePct.toFixed(2)}%
                </span>
                <span className="text-[11px] text-[var(--text-faint)] truncate">
                  · {changeHint}
                </span>
              </>
            ) : (
              <span className="text-[11px] text-[var(--text-faint)]">
                {loading && !item.latest ? '正在拉取最新成交额…' : changeHint}
              </span>
            )}
          </div>
        </div>

        {/* Compact 14-day Mini History Spark-Bars */}
        {recentBars.length >= 2 ? (
          <div
            className="rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 space-y-1.5"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <div className="flex items-center justify-between text-[10px] text-[var(--text-faint)] tabular-nums">
              {activePoint ? (
                <>
                  <span className="font-medium text-[var(--text-secondary)]">
                    {activePoint.date}
                  </span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {formatAmount(activePoint.amount)} {item.unit}
                  </span>
                </>
              ) : (
                <>
                  <span>近 {recentBars.length} 日走势</span>
                  {item.avg5 !== null ? (
                    <span>
                      5日均 {formatAmount(item.avg5)} {item.unit}
                    </span>
                  ) : (
                    <span>
                      {recentBars[0].date.slice(5)} ~ {recentBars[recentBars.length - 1].date.slice(5)}
                    </span>
                  )}
                </>
              )}
            </div>
            <div className="flex items-end gap-1 h-9">
              {recentBars.map((pt, idx) => {
                const span = maxBar - minBar;
                const ratio =
                  span > 0
                    ? 0.28 + ((pt.amount - minBar) / span) * 0.72
                    : 0.65;
                const isLatest = idx === recentBars.length - 1;
                const isHovered = idx === hoveredIdx;
                return (
                  <button
                    key={pt.date}
                    type="button"
                    aria-label={`${pt.date}: ${formatAmount(pt.amount)} ${item.unit}`}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onFocus={() => setHoveredIdx(idx)}
                    onClick={() => setHoveredIdx(idx === hoveredIdx ? null : idx)}
                    className="flex-1 h-full flex items-end cursor-pointer group focus:outline-none"
                    title={`${pt.date} · ${formatAmount(pt.amount)} ${item.unit}`}
                  >
                    <span
                      style={{ height: `${Math.round(ratio * 100)}%` }}
                      className={`w-full rounded-sm transition-all ${
                        isHovered || (hoveredIdx === null && isLatest)
                          ? BAR_ACTIVE_CLASS[item.id]
                          : BAR_MUTED_CLASS[item.id]
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
            {item.latest
              ? '今日起已写入云端归档 · 次日即可对比逐日历史趋势'
              : loading
                ? '正在加载历史序列…'
                : '暂未获取到历史序列'}
          </div>
        )}
      </div>

      {/* Bottom: Divider + Methodology + Date & Expandable History */}
      <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2.5">
        <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
          {item.methodology}
        </p>

        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-faint)]">
          <span className="tabular-nums truncate">
            {item.latest ? `统计日 ${item.latest.date}` : '等待同步'}
            {item.recordedDays > 0 ? ` · 已存 ${item.recordedDays} 日` : ''}
          </span>

          {item.history.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-0.5 font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] transition cursor-pointer shrink-0"
            >
              <span>历史明细</span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {expanded && historyRows.length > 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] max-h-44 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {historyRows.map((row) => {
              const rowUp = (row.pct ?? 0) >= 0;
              return (
                <div
                  key={row.date}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] tabular-nums"
                >
                  <span className="text-[var(--text-muted)]">{row.date}</span>
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {formatAmount(row.amount)} {item.unit}
                    </span>
                    <span
                      className={`w-14 text-right font-medium ${
                        row.pct === null
                          ? 'text-[var(--text-faint)]'
                          : rowUp
                            ? 'text-rose-500'
                            : 'text-emerald-500'
                      }`}
                    >
                      {row.pct === null ? '—' : `${rowUp ? '+' : ''}${row.pct.toFixed(2)}%`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function MarketTurnoverSection({
  data,
  loading,
}: {
  data: TurnoverApiResponse | null;
  loading: boolean;
}) {
  const markets: MarketTurnoverItem[] = [
    data?.markets?.cn ?? PLACEHOLDER_MARKETS[0],
    data?.markets?.hk ?? PLACEHOLDER_MARKETS[1],
    data?.markets?.us ?? PLACEHOLDER_MARKETS[2],
    data?.markets?.crypto ?? PLACEHOLDER_MARKETS[3],
  ];

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2 px-0.5 pt-1">
        <div className="text-xs font-semibold text-[var(--text-muted)]">
          市场成交额 · A股 / 港股 / 美股 / 加密
        </div>
        <span className="text-[11px] text-[var(--text-faint)]">
          自动按日归档历史记录
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {markets.map((item) => (
          <TurnoverCard key={item.id} item={item} loading={loading} />
        ))}
      </div>
    </section>
  );
}
