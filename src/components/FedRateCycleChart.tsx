import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface OverlayChartPoint {
  date: string;
  label: string;
  rateUpper: number;
  rateLower: number;
  rateRange: string;
  direction: 'baseline' | 'hike' | 'cut';
  spy: number | null;
  spyReturnPct: number | null;
  decisionNote: string | null;
}

export interface GradientStop {
  offset: string;
  color: string;
}

function OverlayTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: OverlayChartPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  const dirLabel =
    pt.direction === 'hike' ? '加息周期' : pt.direction === 'cut' ? '降息周期' : '零利率基线';
  const dirClass =
    pt.direction === 'hike'
      ? 'text-rose-500'
      : pt.direction === 'cut'
        ? 'text-emerald-500'
        : 'text-[var(--text-muted)]';

  return (
    <div
      className="rounded-xl px-3 py-2 text-[11px] shadow-lg border space-y-1 tabular-nums"
      style={{
        backgroundColor: 'var(--chart-tooltip-bg)',
        borderColor: 'var(--chart-tooltip-border)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-center justify-between gap-3 font-semibold">
        <span>{pt.date}</span>
        <span className={dirClass}>{dirLabel}</span>
      </div>

      {pt.spy !== null && (
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
            <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
            <span>SPY</span>
          </span>
          <span className="font-bold text-[var(--text-primary)]">
            ${pt.spy.toFixed(2)}
            {pt.spyReturnPct !== null && (
              <span
                className={`ml-1.5 font-semibold ${
                  pt.spyReturnPct >= 0 ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {pt.spyReturnPct >= 0 ? '+' : ''}
                {pt.spyReturnPct.toFixed(1)}%
              </span>
            )}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
          <span
            className={`w-2 h-2 rounded-sm shrink-0 ${
              pt.direction === 'hike'
                ? 'bg-rose-500'
                : pt.direction === 'cut'
                  ? 'bg-emerald-500'
                  : 'bg-slate-400'
            }`}
          />
          <span>目标利率</span>
        </span>
        <span className="font-bold text-[var(--text-primary)]">{pt.rateRange}</span>
      </div>

      {pt.decisionNote && (
        <div className={`pt-0.5 border-t border-[var(--border-subtle)] font-semibold ${dirClass}`}>
          {pt.decisionNote}
        </div>
      )}
    </div>
  );
}

export interface FedRateCycleChartProps {
  points: OverlayChartPoint[];
  stops: GradientStop[];
  rateDomainMax: number;
  spyDomain: [number, number];
  yearTickDates: string[];
  hasSpy: boolean;
}

export default function FedRateCycleChart({
  points,
  stops,
  rateDomainMax,
  spyDomain,
  yearTickDates,
  hasSpy,
}: FedRateCycleChartProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart
        data={points}
        margin={{ top: 8, right: hasSpy ? 4 : 8, left: -16, bottom: 0 }}
      >
        <defs>
          <linearGradient id="fedCycleStrokeGrad" x1="0" y1="0" x2="1" y2="0">
            {stops.map((s, idx) => (
              <stop key={`s-${idx}`} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
          <linearGradient id="fedCycleFillGrad" x1="0" y1="0" x2="1" y2="0">
            {stops.map((s, idx) => (
              <stop
                key={`f-${idx}`}
                offset={s.offset}
                stopColor={s.color}
                stopOpacity={0.22}
              />
            ))}
          </linearGradient>
        </defs>

        <CartesianGrid
          strokeDasharray="3 3"
          vertical={false}
          stroke="var(--chart-grid)"
        />

        <XAxis
          dataKey="date"
          ticks={yearTickDates}
          tickFormatter={(v: string) => v.slice(0, 4)}
          tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          minTickGap={24}
        />

        <YAxis
          yAxisId="rate"
          orientation="left"
          domain={[0, rateDomainMax]}
          tickFormatter={(v: number) => `${v}%`}
          tick={{ fill: 'var(--chart-axis)', fontSize: 10 }}
          axisLine={false}
          tickLine={false}
          width={42}
        />

        {hasSpy && (
          <YAxis
            yAxisId="spy"
            orientation="right"
            domain={spyDomain}
            tickFormatter={(v: number) => `$${Math.round(v)}`}
            tick={{ fill: '#38bdf8', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
        )}

        <Tooltip
          content={<OverlayTooltip />}
          cursor={{ stroke: 'var(--border-strong)', strokeWidth: 1, strokeDasharray: '3 3' }}
        />

        <Area
          yAxisId="rate"
          type="stepAfter"
          dataKey="rateUpper"
          name="目标利率上限"
          stroke="url(#fedCycleStrokeGrad)"
          strokeWidth={2}
          fill="url(#fedCycleFillGrad)"
          isAnimationActive={false}
        />

        {hasSpy && (
          <Line
            yAxisId="spy"
            type="monotone"
            dataKey="spy"
            name="SPY"
            stroke="#38bdf8"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 3.5, fill: '#38bdf8', stroke: 'var(--surface-card)', strokeWidth: 1.5 }}
            connectNulls
            isAnimationActive={false}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
