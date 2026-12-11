"use client";

import { useMemo } from "react";
import { RotateCcw, Sparkles, Zap } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EChartBox } from "@circle/components/charts/EChartBox";
import { WALL_STREET_CONSENSUS } from "@circle/data/crcl-baseline";
import { fmtBillions, fmtMillions, fmtSignedPct, fmtUsd } from "@circle/lib/format";
import {
  buildSensitivityMatrix,
  DEFAULT_SCENARIOS,
} from "@circle/lib/valuation";
import type {
  ScenarioPreset,
  ValuationInputs,
  ValuationResult,
} from "@circle/types/crcl";
import type { EChartsCoreOption } from "echarts";

interface ValuationLabTabProps {
  inputs: ValuationInputs;
  preset: ScenarioPreset;
  valuation: ValuationResult;
  currentPrice: number;
  liveUsdcB: number;
  liveRrrPct: number;
  onChangeInputs: (next: ValuationInputs, preset?: ScenarioPreset) => void;
  onApplyPreset: (preset: Exclude<ScenarioPreset, "custom">) => void;
  onSyncLiveMacro: () => void;
}

const RATES_AXIS = [2.25, 2.75, 3.25, 3.55, 4.0, 4.5];
const USDC_AXIS = [55, 65, 75, 85, 100, 120];

export function ValuationLabTab({
  inputs,
  preset,
  valuation,
  currentPrice,
  liveUsdcB,
  liveRrrPct,
  onChangeInputs,
  onApplyPreset,
  onSyncLiveMacro,
}: ValuationLabTabProps) {
  const matrix = useMemo(
    () => buildSensitivityMatrix(inputs, currentPrice, RATES_AXIS, USDC_AXIS),
    [inputs, currentPrice]
  );

  const heatmapOption = useMemo<EChartsCoreOption>(() => {
    const data: Array<[number, number, number]> = [];
    for (let y = 0; y < USDC_AXIS.length; y++) {
      for (let x = 0; x < RATES_AXIS.length; x++) {
        data.push([x, y, Number(matrix[y][x].fairValue.toFixed(1))]);
      }
    }
    const vals = data.map((d) => d[2]);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);

    return {
      backgroundColor: "transparent",
      tooltip: {
        position: "top",
        backgroundColor: "rgba(13,20,33,0.95)",
        borderColor: "rgba(148,163,184,0.25)",
        textStyle: { color: "#e2e8f0", fontSize: 12 },
        formatter: (params: { value: [number, number, number] }) => {
          const [x, y] = params.value;
          const cell = matrix[y][x];
          const sign = cell.upsidePct >= 0 ? "+" : "";
          return [
            `<b>RRR ${cell.ratePct.toFixed(2)}% × USDC $${cell.usdcB}B</b>`,
            `目标股价: <b>$${cell.fairValue.toFixed(2)}</b> (${sign}${cell.upsidePct.toFixed(1)}%)`,
            `年化经常性 EBITDA: $${cell.ebitdaM.toFixed(0)}M`,
          ].join("<br/>");
        },
      },
      grid: { top: 22, bottom: 44, left: 56, right: 20 },
      xAxis: {
        type: "category",
        data: RATES_AXIS.map((r) => `${r.toFixed(2)}%`),
        name: "Reserve Return Rate",
        nameLocation: "middle",
        nameGap: 26,
        nameTextStyle: { color: "#94a3b8", fontSize: 11 },
        axisLabel: { color: "#cbd5e1", fontSize: 11 },
        splitArea: { show: true },
      },
      yAxis: {
        type: "category",
        data: USDC_AXIS.map((u) => `$${u}B`),
        axisLabel: { color: "#cbd5e1", fontSize: 11 },
        splitArea: { show: true },
      },
      visualMap: {
        min: minVal,
        max: maxVal,
        show: false,
        inRange: {
          color: ["#7f1d1d", "#9a3412", "#854d0e", "#065f46", "#059669"],
        },
      },
      series: [
        {
          name: "目标股价",
          type: "heatmap",
          data,
          label: {
            show: true,
            color: "#f8fafc",
            fontSize: 11,
            fontWeight: 600,
            formatter: (params: { value: [number, number, number] }) => {
              const [x, y, val] = params.value;
              const up = matrix[y][x].upsidePct;
              const sign = up >= 0 ? "+" : "";
              return `$${val.toFixed(0)}\n(${sign}${up.toFixed(0)}%)`;
            },
          },
          itemStyle: {
            borderColor: "#080c14",
            borderWidth: 2,
            borderRadius: 4,
          },
        },
      ],
    };
  }, [matrix]);

  const modelComparisonData = [
    { name: "模型A\nEV/EBITDA", value: Number(valuation.modelA.perShare.toFixed(2)), fill: "#22d3ee" },
    { name: "模型B\nSOTP分部", value: Number(valuation.modelB.perShare.toFixed(2)), fill: "#38bdf8" },
    { name: "模型C\nEV/RLDC", value: Number(valuation.modelC.perShare.toFixed(2)), fill: "#a855f7" },
    { name: "综合加权\n公允价", value: Number(valuation.fairValue.toFixed(2)), fill: "#10b981" },
    { name: "街区均值\n共识目标", value: WALL_STREET_CONSENSUS.avgTarget, fill: "#64748b" },
  ];

  const updateField = <K extends keyof ValuationInputs>(
    key: K,
    value: ValuationInputs[K]
  ) => {
    onChangeInputs({ ...inputs, [key]: value }, "custom");
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left 4 cols: Interactive Sliders */}
      <div className="terminal-card rounded-xl p-4 xl:col-span-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              估值参数控制台
            </h2>
            <p className="text-[11px] text-slate-400">
              调整任一参数，全站公允价值与买卖点位实时重算
            </p>
          </div>
          <button
            type="button"
            onClick={onSyncLiveMacro}
            className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20"
            title="将 USDC 规模与利率同步为当前实时链上/SOFR 推算值"
          >
            <Zap className="h-3 w-3" />
            同步实时宏观
          </button>
        </div>

        {/* Scenario Presets */}
        <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-1">
          {(["bear", "base", "bull"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onApplyPreset(k)}
              className={`rounded-md py-1.5 text-xs font-semibold transition ${
                preset === k
                  ? k === "bear"
                    ? "bg-rose-500/20 text-rose-200 border border-rose-500/40"
                    : k === "base"
                    ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/40"
                    : "bg-emerald-500/20 text-emerald-200 border border-emerald-500/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {DEFAULT_SCENARIOS[k].label}
            </button>
          ))}
        </div>

        {/* Sliders */}
        <div className="space-y-3 text-xs">
          <SliderField
            label="远期平均 USDC 规模"
            valueDisplay={`$${inputs.usdcAvgB.toFixed(1)}B`}
            subHint={`实时链上 $${liveUsdcB.toFixed(1)}B`}
            min={45}
            max={160}
            step={1}
            value={inputs.usdcAvgB}
            onChange={(v) => updateField("usdcAvgB", v)}
          />
          <SliderField
            label="储备收益率 (RRR)"
            valueDisplay={`${inputs.rrrPct.toFixed(2)}%`}
            subHint={`SOFR拟合 ${liveRrrPct.toFixed(2)}%`}
            min={1.5}
            max={5.0}
            step={0.05}
            value={inputs.rrrPct}
            onChange={(v) => updateField("rrrPct", v)}
          />
          <SliderField
            label="核心储备 RLDC Margin"
            valueDisplay={`${inputs.coreRldcMarginPct.toFixed(1)}%`}
            subHint="Q3核心口径 37.4%"
            min={32}
            max={52}
            step={0.5}
            value={inputs.coreRldcMarginPct}
            onChange={(v) => updateField("coreRldcMarginPct", v)}
          />
          <SliderField
            label="年化经常性非利息收入"
            valueDisplay={`$${inputs.recurringNonInterestM}M`}
            subHint="剔除一次性代币预售"
            min={60}
            max={500}
            step={10}
            value={inputs.recurringNonInterestM}
            onChange={(v) => updateField("recurringNonInterestM", v)}
          />
          <SliderField
            label="年化 Adjusted OpEx"
            valueDisplay={`$${inputs.annualOpexM}M`}
            subHint="Q3年化 ~$556M"
            min={450}
            max={750}
            step={10}
            value={inputs.annualOpexM}
            onChange={(v) => updateField("annualOpexM", v)}
          />
          <SliderField
            label="目标 EV / 经常性 EBITDA"
            valueDisplay={`${inputs.targetEvEbitda}x`}
            subHint="可比平台 15x–24x"
            min={10}
            max={32}
            step={0.5}
            value={inputs.targetEvEbitda}
            onChange={(v) => updateField("targetEvEbitda", v)}
          />
          <SliderField
            label="目标 EV / Forward RLDC"
            valueDisplay={`${inputs.targetEvRldc}x`}
            subHint="中枢 9x–12x"
            min={5}
            max={18}
            step={0.5}
            value={inputs.targetEvRldc}
            onChange={(v) => updateField("targetEvRldc", v)}
          />
          <SliderField
            label="Arc / 自有稳定币期权估值"
            valueDisplay={`$${inputs.arcAndCorpOptionB.toFixed(2)}B`}
            subHint="SOTP 加回项"
            min={0}
            max={4}
            step={0.1}
            value={inputs.arcAndCorpOptionB}
            onChange={(v) => updateField("arcAndCorpOptionB", v)}
          />
        </div>

        <button
          type="button"
          onClick={() => onApplyPreset("base")}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 py-2 text-xs text-slate-300 hover:border-slate-600 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          重置为中性 Base 参数
        </button>
      </div>

      {/* Right 8 cols: Heatmap + Model Breakdown + Reverse DCF */}
      <div className="space-y-5 xl:col-span-8">
        {/* Summary strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="terminal-card rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">综合加权公允价</div>
            <div className="mt-1 tabular-nums text-xl font-bold text-cyan-300">
              {fmtUsd(valuation.fairValue)}
            </div>
            <div className="text-[10px] text-slate-400">
              区间 {fmtUsd(valuation.bearFairValue, 0)} – {fmtUsd(valuation.bullFairValue, 0)}
            </div>
          </div>
          <div className="terminal-card rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">年化储备总收入</div>
            <div className="mt-1 tabular-nums text-xl font-bold text-white">
              {fmtBillions(valuation.annualReserveIncomeM / 1000)}
            </div>
            <div className="text-[10px] text-slate-400">
              Forward RLDC {fmtMillions(valuation.annualForwardRldcM)}
            </div>
          </div>
          <div className="terminal-card rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">年化经常性 EBITDA</div>
            <div className="mt-1 tabular-nums text-xl font-bold text-emerald-300">
              {fmtMillions(valuation.annualRecurringEbitdaM)}
            </div>
            <div className="text-[10px] text-slate-400">
              隐含 EV {fmtBillions(valuation.modelA.impliedEvB)}
            </div>
          </div>
          <div className="terminal-card rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">当前市值隐含 USDC</div>
            <div className="mt-1 tabular-nums text-xl font-bold text-amber-300">
              ${valuation.modelD.impliedUsdcRequiredB.toFixed(1)}B
            </div>
            <div className="text-[10px] text-slate-400">
              较假设 {fmtSignedPct(valuation.modelD.usdcGapPct, 1)}
            </div>
          </div>
        </div>

        {/* 2D Sensitivity Heatmap */}
        <div className="terminal-card rounded-xl p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                「利率 (RRR) × USDC 流通规模」二维敏感性估值矩阵
              </h3>
              <p className="text-[11px] text-slate-400">
                单元格展示对应宏观情景下的综合公允股价及相对现价 ({fmtUsd(currentPrice)}) 的潜在涨跌空间
              </p>
            </div>
          </div>
          <EChartBox option={heatmapOption} height={320} />
        </div>

        {/* Model Comparison & SOTP + Reverse DCF */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="terminal-card rounded-xl p-4">
            <h3 className="text-sm font-semibold text-white">
              四维估值模型交叉对比
            </h3>
            <p className="mb-2 text-[11px] text-slate-400">
              蓝色虚线为当前实时股价 ({fmtUsd(currentPrice)})
            </p>
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelComparisonData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148,163,184,0.1)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#94a3b8", fontSize: 10 }}
                    interval={0}
                  />
                  <YAxis
                    tick={{ fill: "#94a3b8", fontSize: 10 }}
                    tickFormatter={(v: number) => `$${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0d1421",
                      borderColor: "#334155",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(v) => [fmtUsd(Number(v)), "目标价"]}
                  />
                  <ReferenceLine
                    y={currentPrice}
                    stroke="#38bdf8"
                    strokeDasharray="4 4"
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {modelComparisonData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="terminal-card flex flex-col justify-between rounded-xl p-4">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                SOTP 分部拆解 & 隐含预期照妖镜
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-slate-900/70 px-3 py-2">
                  <span className="text-slate-300">
                    ① 核心储备息差业务 ({inputs.sotpCoreMultiple}x EBITDA)
                  </span>
                  <span className="tabular-nums font-semibold text-white">
                    {fmtBillions(valuation.modelB.coreEvB)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-900/70 px-3 py-2">
                  <span className="text-slate-300">
                    ② CPN 支付与非利息生态 ({inputs.sotpGrowthMultiple}x + TPV折算)
                  </span>
                  <span className="tabular-nums font-semibold text-cyan-300">
                    {fmtBillions(valuation.modelB.growthEvB)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-900/70 px-3 py-2">
                  <span className="text-slate-300">
                    ③ 企业净现金 ($1.70B) + Arc/期权折价
                  </span>
                  <span className="tabular-nums font-semibold text-emerald-300">
                    {fmtBillions(valuation.modelB.cashAndOptionB)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-amber-500/25 bg-amber-950/20 p-3 text-xs">
              <div className="font-semibold text-amber-300">
                Reverse DCF 反推结论：市场正在定价什么？
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                在当前股价 {fmtUsd(currentPrice)}、{inputs.targetEvEbitda}x EV/EBITDA 与{" "}
                {inputs.rrrPct.toFixed(2)}% RRR 假设下，市场隐含 EV 为{" "}
                <span className="font-semibold text-white">
                  {fmtBillions(valuation.modelD.impliedEvB)}
                </span>
                ，只需 USDC 流通量维持在{" "}
                <span className="font-semibold text-amber-200">
                  ${valuation.modelD.impliedUsdcRequiredB.toFixed(1)}B
                </span>{" "}
                即可支撑现价（2年隐含复合增速{" "}
                {fmtSignedPct(valuation.modelD.impliedCagr2yPct, 1)}）。
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface SliderFieldProps {
  label: string;
  valueDisplay: string;
  subHint: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (val: number) => void;
}

function SliderField({
  label,
  valueDisplay,
  subHint,
  min,
  max,
  step,
  value,
  onChange,
}: SliderFieldProps) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="font-medium text-slate-200">{label}</span>
        <span className="tabular-nums font-semibold text-cyan-300">
          {valueDisplay}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-1.5 w-full cursor-pointer"
      />
      <div className="flex justify-between text-[10px] text-slate-500">
        <span>{min}</span>
        <span>{subHint}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}
