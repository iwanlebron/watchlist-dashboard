import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartRange, SnapshotResponse } from "../types";

interface ChartsGridProps {
  data: SnapshotResponse;
  range: ChartRange;
  onRangeChange: (r: ChartRange) => void;
}

const RANGES: Array<{ key: ChartRange; label: string; months: number }> = [
  { key: "6M", label: "6个月", months: 6 },
  { key: "1Y", label: "1年", months: 12 },
  { key: "3Y", label: "3年", months: 36 },
  { key: "5Y", label: "5年", months: 60 },
];

function filterByRange<T extends { date: string }>(rows: T[], range: ChartRange): T[] {
  if (!rows || rows.length === 0) return [];
  const lastDate = new Date(`${rows[rows.length - 1].date}T00:00:00Z`);
  const months = RANGES.find((r) => r.key === range)?.months ?? 12;
  const cutoff = new Date(lastDate);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  const filtered = rows.filter((r) => r.date >= cutoffStr);
  // 降采样：若点数超过 280，取等间隔点提升交互流畅度，同时保留首尾点
  if (filtered.length <= 280) return filtered;
  const step = Math.ceil(filtered.length / 260);
  const sampled = [];
  for (let i = 0; i < filtered.length; i += step) {
    sampled.push(filtered[i]);
  }
  if (sampled[sampled.length - 1] !== filtered[filtered.length - 1]) {
    sampled.push(filtered[filtered.length - 1]);
  }
  return sampled;
}

const TOOLTIP_STYLE = {
  backgroundColor: "#0b1220",
  border: "1px solid #334155",
  borderRadius: "8px",
  fontSize: "12px",
  color: "#e2e8f0",
};

export function ChartsGrid({ data, range, onRangeChange }: ChartsGridProps) {
  const priceSeries = useMemo(
    () => filterByRange(data.charts.priceAndMa, range),
    [data.charts.priceAndMa, range]
  );

  const relSeries = useMemo(() => {
    const sliced = filterByRange(data.charts.relativePerformance, range);
    if (sliced.length === 0) return [];
    const baseQqq = sliced.find((p) => p.qqq && p.qqq > 0)?.qqq ?? 1;
    const baseQqqe = sliced.find((p) => p.qqqe && p.qqqe > 0)?.qqqe ?? 1;
    const baseSpy = sliced.find((p) => p.spy && p.spy > 0)?.spy ?? 1;
    return sliced.map((p) => ({
      date: p.date,
      qqqIdx: p.qqq ? Number(((p.qqq / baseQqq) * 100).toFixed(2)) : null,
      qqqeIdx: p.qqqe ? Number(((p.qqqe / baseQqqe) * 100).toFixed(2)) : null,
      spyIdx: p.spy ? Number(((p.spy / baseSpy) * 100).toFixed(2)) : null,
    }));
  }, [data.charts.relativePerformance, range]);

  const ratesSeries = useMemo(
    () => filterByRange(data.charts.ratesAndVxn, range),
    [data.charts.ratesAndVxn, range]
  );

  const peDist = data.peDistribution || [];

  return (
    <section className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-sm sm:text-base font-semibold text-slate-100">
            四维趋势与结构图表
          </h2>
          <p className="text-xs text-slate-400">
            覆盖价格趋势、估值锚（10Y 美债与实际利率）、内部结构（QQQ vs QQQE）与成分股估值分布
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800 w-fit">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => onRangeChange(r.key)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                range === r.key
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 图表1：NDX 点位、MA200 与 52周高点回撤 */}
        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">NDX 趋势与 200 日均线 (MA200)</h3>
              <p className="text-[11px] text-slate-400">
                蓝线: NDX 收盘 · 橙虚线: MA200 · 下方阴影区: 滚动 52 周高点回撤 (%)
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={priceSeries} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v) => String(v).slice(2, 7)}
                  minTickGap={32}
                />
                <YAxis
                  yAxisId="left"
                  domain={["auto", "auto"]}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  width={56}
                  tickFormatter={(v) => `${(Number(v) / 1000).toFixed(1)}k`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[-40, 5]}
                  tick={{ fill: "#f43f5e", fontSize: 11 }}
                  width={42}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, name) => {
                    const label = String(name ?? "");
                    if (label === "回撤 %") return [`${Number(value ?? 0).toFixed(2)}%`, label];
                    return [Number(value ?? 0).toLocaleString("en-US"), label];
                  }}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="ndx"
                  name="NDX"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="ma200"
                  name="MA200"
                  stroke="#f59e0b"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="drawdownPct"
                  name="回撤 %"
                  stroke="#fb7185"
                  strokeWidth={1.2}
                  dot={false}
                  opacity={0.7}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 图表2：10Y 美债名义利率 vs 10Y TIPS 实际利率 & VXN */}
        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                估值利率锚：US10Y 名义 vs TIPS 实际利率 (%)
              </h3>
              <p className="text-[11px] text-slate-400">
                红线: 10Y 美债 · 紫线: 10Y TIPS 实际利率 · 右轴虚线: VXN 纳指波动率
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ratesSeries} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="us10yGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#fb7185" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#fb7185" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v) => String(v).slice(2, 7)}
                  minTickGap={32}
                />
                <YAxis
                  yAxisId="left"
                  domain={["auto", "auto"]}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  width={42}
                  tickFormatter={(v) => `${Number(v).toFixed(1)}%`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={["auto", "auto"]}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  width={36}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <ReferenceLine yAxisId="left" y={4.5} stroke="#475569" strokeDasharray="3 3" />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="us10y"
                  name="US10Y %"
                  stroke="#fb7185"
                  fill="url(#us10yGrad)"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="tips10y"
                  name="TIPS 10Y %"
                  stroke="#a78bfa"
                  strokeWidth={1.8}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="vxn"
                  name="VXN 波动率"
                  stroke="#22d3ee"
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                  dot={false}
                  opacity={0.75}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 图表3：市值加权 QQQ vs 等权 QQQE vs 大盘 SPY 归一化相对收益 */}
        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                结构强弱对比：QQQ vs 等权 QQQE vs SPY (起点=100)
              </h3>
              <p className="text-[11px] text-slate-400">
                观察巨头抱团（QQQ 领先）还是广度扩散轮动（QQQE 领先）
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={relSeries} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickFormatter={(v) => String(v).slice(2, 7)}
                  minTickGap={32}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  width={44}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <ReferenceLine y={100} stroke="#475569" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="qqqIdx"
                  name="QQQ (市值加权)"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="qqqeIdx"
                  name="QQQE (等权)"
                  stroke="#34d399"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="spyIdx"
                  name="SPY (标普500)"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 图表4：成分股 Forward P/E 分布（权重占比 vs 家数） */}
        <div className="terminal-card rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                NDX 成分股 Forward P/E 分布结构
              </h3>
              <p className="text-[11px] text-slate-400">
                柱状为各估值区间占指数总权重比 (%)，用于识别是全面高估还是局部结构溢价
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={peDist} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <YAxis
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  width={42}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(value, _name, item) => [
                    `${Number(value ?? 0).toFixed(2)}% 权重 (${(item?.payload as { count?: number } | undefined)?.count ?? 0} 只)`,
                    "区间占比",
                  ]}
                />
                <Bar dataKey="weightPct" radius={[6, 6, 0, 0]}>
                  {peDist.map((entry, idx) => {
                    const color =
                      idx <= 1 ? "#34d399" : idx <= 3 ? "#38bdf8" : idx === 4 ? "#fbbf24" : "#fb7185";
                    return <Cell key={entry.label} fill={color} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
