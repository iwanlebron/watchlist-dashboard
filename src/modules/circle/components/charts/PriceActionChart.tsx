"use client";

import { useMemo, useState } from "react";
import { EChartBox } from "@circle/components/charts/EChartBox";
import type { OhlcvBar, TechnicalIndicators, TradingSignalResult } from "@circle/types/crcl";
import type { EChartsCoreOption } from "echarts";

interface PriceActionChartProps {
  history: OhlcvBar[];
  technicals: TechnicalIndicators;
  signal: TradingSignalResult;
  fairValue: number;
}

type RangeKey = "1M" | "3M" | "6M" | "1Y";

export function PriceActionChart({
  history,
  technicals,
  signal,
  fairValue,
}: PriceActionChartProps) {
  const [range, setRange] = useState<RangeKey>("6M");
  const [showZones, setShowZones] = useState(true);

  const sliceCount =
    range === "1M" ? 22 : range === "3M" ? 63 : range === "6M" ? 126 : history.length;

  const option = useMemo<EChartsCoreOption>(() => {
    const startIdx = Math.max(0, history.length - sliceCount);
    const bars = history.slice(startIdx);
    const dates = bars.map((b) => b.date);
    const ohlc = bars.map((b) => [b.open, b.close, b.low, b.high]);
    const volumes = bars.map((b) => ({
      value: b.volume,
      itemStyle: {
        color:
          b.close >= b.open
            ? "rgba(244, 63, 94, 0.48)"
            : "rgba(16, 185, 129, 0.45)",
      },
    }));
    const ma20 = technicals.ma20Series.slice(startIdx);
    const ma50 = technicals.ma50Series.slice(startIdx);
    const rsi = technicals.rsiSeries.slice(startIdx);

    const strongBuy = signal.zones.find((z) => z.id === "strong_buy")!;
    const buy = signal.zones.find((z) => z.id === "buy")!;
    const trim = signal.zones.find((z) => z.id === "trim")!;
    const sell = signal.zones.find((z) => z.id === "sell")!;

    const markLineData = showZones
      ? [
          {
            yAxis: Number(fairValue.toFixed(2)),
            name: "公允价值",
            lineStyle: { color: "#22d3ee", width: 1.5, type: "dashed" },
            label: {
              formatter: `公允 $${fairValue.toFixed(2)}`,
              color: "#22d3ee",
              backgroundColor: "rgba(8,12,20,0.85)",
              padding: [2, 6],
              borderRadius: 4,
            },
          },
          {
            yAxis: buy.high,
            name: "建仓上限",
            lineStyle: { color: "#14b8a6", width: 1, type: "dotted" },
            label: {
              formatter: `建仓 < $${buy.high?.toFixed(2)}`,
              color: "#5eead4",
              position: "insideStartTop",
            },
          },
          {
            yAxis: strongBuy.high,
            name: "强买上限",
            lineStyle: { color: "#10b981", width: 1, type: "dotted" },
            label: {
              formatter: `强买 < $${strongBuy.high?.toFixed(2)}`,
              color: "#6ee7b7",
              position: "insideStartBottom",
            },
          },
          {
            yAxis: trim.low,
            name: "止盈触发",
            lineStyle: { color: "#f97316", width: 1, type: "dotted" },
            label: {
              formatter: `止盈 > $${trim.low.toFixed(2)}`,
              color: "#fdba74",
              position: "insideStartTop",
            },
          },
          {
            yAxis: sell.low,
            name: "高估警戒",
            lineStyle: { color: "#f43f5e", width: 1, type: "dotted" },
            label: {
              formatter: `卖出 > $${sell.low.toFixed(2)}`,
              color: "#fda4af",
              position: "insideStartTop",
            },
          },
        ]
      : [];

    const markAreaData = showZones
      ? [
          [
            {
              yAxis: strongBuy.low,
              itemStyle: { color: "rgba(16, 185, 129, 0.10)" },
            },
            { yAxis: strongBuy.high ?? buy.low },
          ],
          [
            {
              yAxis: buy.low,
              itemStyle: { color: "rgba(20, 184, 166, 0.06)" },
            },
            { yAxis: buy.high ?? trim.low },
          ],
          [
            {
              yAxis: trim.low,
              itemStyle: { color: "rgba(249, 115, 22, 0.07)" },
            },
            { yAxis: trim.high ?? sell.low },
          ],
        ]
      : [];

    return {
      backgroundColor: "transparent",
      animationDuration: 300,
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
        backgroundColor: "rgba(13, 20, 33, 0.95)",
        borderColor: "rgba(148, 163, 184, 0.25)",
        textStyle: { color: "#e2e8f0", fontSize: 12 },
      },
      axisPointer: {
        link: [{ xAxisIndex: "all" }],
      },
      grid: [
        { left: 54, right: 20, top: 24, height: "54%" },
        { left: 54, right: 20, top: "66%", height: "12%" },
        { left: 54, right: 20, top: "82%", height: "13%" },
      ],
      xAxis: [
        {
          type: "category",
          data: dates,
          boundaryGap: true,
          axisLine: { lineStyle: { color: "#334155" } },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
        {
          type: "category",
          gridIndex: 1,
          data: dates,
          boundaryGap: true,
          axisLine: { lineStyle: { color: "#334155" } },
          axisLabel: { show: false },
          splitLine: { show: false },
        },
        {
          type: "category",
          gridIndex: 2,
          data: dates,
          boundaryGap: true,
          axisLine: { lineStyle: { color: "#334155" } },
          axisLabel: { color: "#94a3b8", fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      yAxis: [
        {
          scale: true,
          position: "left",
          axisLine: { show: false },
          axisLabel: { color: "#94a3b8", fontSize: 10, formatter: "${value}" },
          splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.08)" } },
        },
        {
          gridIndex: 1,
          scale: true,
          splitNumber: 2,
          axisLabel: { show: false },
          axisLine: { show: false },
          splitLine: { show: false },
        },
        {
          gridIndex: 2,
          min: 0,
          max: 100,
          interval: 50,
          axisLabel: { color: "#64748b", fontSize: 10 },
          splitLine: { lineStyle: { color: "rgba(148, 163, 184, 0.08)" } },
        },
      ],
      series: [
        {
          name: "CRCL",
          type: "candlestick",
          data: ohlc,
          itemStyle: {
            color: "#f43f5e",
            color0: "#10b981",
            borderColor: "#f43f5e",
            borderColor0: "#10b981",
          },
          markLine: {
            symbol: ["none", "none"],
            silent: true,
            data: markLineData,
          },
          markArea: {
            silent: true,
            data: markAreaData,
          },
        },
        {
          name: "MA20",
          type: "line",
          data: ma20,
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 1.4, color: "#38bdf8" },
        },
        {
          name: "MA50",
          type: "line",
          data: ma50,
          smooth: true,
          showSymbol: false,
          lineStyle: { width: 1.4, color: "#a855f7" },
        },
        {
          name: "成交量",
          type: "bar",
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: volumes,
        },
        {
          name: "RSI(14)",
          type: "line",
          xAxisIndex: 2,
          yAxisIndex: 2,
          data: rsi,
          showSymbol: false,
          lineStyle: { width: 1.4, color: "#f59e0b" },
          markLine: {
            symbol: ["none", "none"],
            silent: true,
            lineStyle: { color: "rgba(148,163,184,0.3)", type: "dashed" },
            label: { show: false },
            data: [{ yAxis: 30 }, { yAxis: 70 }],
          },
        },
      ],
    };
  }, [history, sliceCount, technicals, signal, fairValue, showZones]);

  return (
    <div className="terminal-card rounded-xl p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-white">
            CRCL 量价走势 × 估值买卖点位走廊
          </h2>
          <p className="text-[11px] text-slate-400">
            日线 K 线 + MA20(蓝) / MA50(紫) + 成交量 + RSI(14)，估值点位随模型参数实时联动
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowZones((v) => !v)}
            className={`rounded-md border px-2.5 py-1 text-xs transition ${
              showZones
                ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                : "border-slate-700 bg-slate-900 text-slate-400"
            }`}
          >
            {showZones ? "点位带: 开" : "点位带: 关"}
          </button>
          <div className="flex rounded-md border border-slate-800 bg-slate-950/70 p-0.5 text-xs">
            {(["1M", "3M", "6M", "1Y"] as RangeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                className={`rounded px-2 py-0.5 transition ${
                  range === key
                    ? "bg-slate-800 font-semibold text-cyan-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      <EChartBox option={option} height={430} />

      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] sm:grid-cols-5">
        <div>
          <span className="text-slate-400">MA20: </span>
          <span className="tabular-nums font-medium text-sky-300">
            {technicals.ma20 ? `$${technicals.ma20.toFixed(2)}` : "--"}
          </span>
        </div>
        <div>
          <span className="text-slate-400">MA50: </span>
          <span className="tabular-nums font-medium text-purple-300">
            {technicals.ma50 ? `$${technicals.ma50.toFixed(2)}` : "--"}
          </span>
        </div>
        <div>
          <span className="text-slate-400">RSI(14): </span>
          <span
            className={`tabular-nums font-medium ${
              (technicals.rsi14 ?? 50) <= 35
                ? "text-emerald-300"
                : (technicals.rsi14 ?? 50) >= 70
                ? "text-rose-300"
                : "text-amber-300"
            }`}
          >
            {technicals.rsi14 ?? "--"}
          </span>
        </div>
        <div>
          <span className="text-slate-400">布林下轨: </span>
          <span className="tabular-nums font-medium text-slate-200">
            {technicals.bbLower ? `$${technicals.bbLower.toFixed(2)}` : "--"}
          </span>
        </div>
        <div>
          <span className="text-slate-400">52W 分位: </span>
          <span className="tabular-nums font-medium text-slate-200">
            {technicals.week52PositionPct.toFixed(1)}%
          </span>
        </div>
      </div>
    </div>
  );
}
