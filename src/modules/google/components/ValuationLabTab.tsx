import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calculator, Layers, RotateCcw, Users } from 'lucide-react';
import type {
  BalanceSheetAndConsensus,
  ReverseDcfInputs,
  SotpInputs,
} from '../types/dashboard';
import type {
  PeerComparisonRow,
  ReverseDcfResult,
  SotpResult,
} from '../lib/valuation';

interface ValuationLabTabProps {
  livePrice: number;
  treasury10YPct: number;
  consensus: BalanceSheetAndConsensus;
  sotpInputs: SotpInputs;
  onChangeSotpInputs: (next: SotpInputs) => void;
  onResetSotp: () => void;
  sotp: SotpResult;
  reverseDcfInputs: ReverseDcfInputs;
  onChangeReverseDcfInputs: (next: ReverseDcfInputs) => void;
  reverseDcf: ReverseDcfResult;
  peers: PeerComparisonRow[];
}

export function ValuationLabTab({
  livePrice,
  treasury10YPct,
  consensus,
  sotpInputs,
  onChangeSotpInputs,
  onResetSotp,
  sotp,
  reverseDcfInputs,
  onChangeReverseDcfInputs,
  reverseDcf,
  peers,
}: ValuationLabTabProps) {
  const applyPreset = (preset: 'bear' | 'base' | 'bull') => {
    if (preset === 'bear') {
      onChangeSotpInputs({
        servicesEbitMultiple: 15.0,
        cloudEvSalesMultiple: 6.0,
        waymoValuationB: 40,
        equityHaircutPct: 30,
        corporateCostMultiple: 17,
      });
    } else if (preset === 'base') {
      onResetSotp();
    } else {
      onChangeSotpInputs({
        servicesEbitMultiple: 21.0,
        cloudEvSalesMultiple: 11.0,
        waymoValuationB: 160,
        equityHaircutPct: 5,
        corporateCostMultiple: 13,
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Section 1: Interactive SOTP Simulator */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                SOTP 分部加总估值模拟器（Sum-of-the-Parts）
              </h2>
              <p className="text-xs text-slate-400">
                分别对广告现金牛、高增速 Cloud、Waymo 期权与资产负债表独立定价，消除合并 P/E 的结构性扭曲
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset('bear')}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              保守情景
            </button>
            <button
              type="button"
              onClick={() => applyPreset('base')}
              className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs text-sky-300 hover:bg-sky-500/25 cursor-pointer"
            >
              基准情景
            </button>
            <button
              type="button"
              onClick={() => applyPreset('bull')}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
            >
              乐观情景
            </button>
            <button
              type="button"
              onClick={onResetSotp}
              title="恢复默认"
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Sliders */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">
                  Google Services EV/EBIT 倍数 (NTM ${consensus.ntmServicesEbit.toFixed(0)}B)
                </span>
                <span className="font-mono-num font-bold text-sky-300">
                  {sotpInputs.servicesEbitMultiple.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={12}
                max={24}
                step={0.5}
                value={sotpInputs.servicesEbitMultiple}
                onChange={(e) =>
                  onChangeSotpInputs({
                    ...sotpInputs,
                    servicesEbitMultiple: Number(e.target.value),
                  })
                }
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>12x (强反垄断折价)</span>
                <span>18.5x (基准)</span>
                <span>24x (AI 提效溢价)</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">
                  Google Cloud EV/Sales 倍数 (NTM ${consensus.ntmCloudRevenue.toFixed(0)}B)
                </span>
                <span className="font-mono-num font-bold text-emerald-300">
                  {sotpInputs.cloudEvSalesMultiple.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={14}
                step={0.5}
                value={sotpInputs.cloudEvSalesMultiple}
                onChange={(e) =>
                  onChangeSotpInputs({
                    ...sotpInputs,
                    cloudEvSalesMultiple: Number(e.target.value),
                  })
                }
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>4x (增速放缓)</span>
                <span>8.5x (基准)</span>
                <span>14x (AI Cloud 溢价)</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">Waymo &amp; Other Bets 独立估值</span>
                <span className="font-mono-num font-bold text-violet-300">
                  ${sotpInputs.waymoValuationB.toFixed(0)}B
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={250}
                step={10}
                value={sotpInputs.waymoValuationB}
                onChange={(e) =>
                  onChangeSotpInputs({
                    ...sotpInputs,
                    waymoValuationB: Number(e.target.value),
                  })
                }
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                <span>$0B (纯安全边际)</span>
                <span>$100B</span>
                <span>$250B (Robotaxi 龙头)</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">股权资产折价</span>
                  <span className="font-mono-num text-amber-300">
                    {sotpInputs.equityHaircutPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  value={sotpInputs.equityHaircutPct}
                  onChange={(e) =>
                    onChangeSotpInputs({
                      ...sotpInputs,
                      equityHaircutPct: Number(e.target.value),
                    })
                  }
                  className="w-full"
                />
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">总部费用倍数</span>
                  <span className="font-mono-num text-rose-300">
                    {sotpInputs.corporateCostMultiple}x
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={22}
                  step={1}
                  value={sotpInputs.corporateCostMultiple}
                  onChange={(e) =>
                    onChangeSotpInputs({
                      ...sotpInputs,
                      corporateCostMultiple: Number(e.target.value),
                    })
                  }
                  className="w-full"
                />
              </div>
            </div>
          </div>

          {/* Right: Bear/Base/Bull Output + Segment Chart */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
                <div className="text-xs text-slate-400">Bear 保守每股价值</div>
                <div className="mt-1 font-mono-num text-xl font-bold text-amber-300">
                  ${sotp.bearPerShare.toFixed(2)}
                </div>
                <div
                  className={`mt-0.5 font-mono-num text-xs ${
                    sotp.upsideBearPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  vs 现价 {sotp.upsideBearPct >= 0 ? '+' : ''}
                  {sotp.upsideBearPct.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3.5">
                <div className="text-xs text-sky-300">Base 基准每股价值</div>
                <div className="mt-1 font-mono-num text-2xl font-bold text-white">
                  ${sotp.basePerShare.toFixed(2)}
                </div>
                <div
                  className={`mt-0.5 font-mono-num text-xs ${
                    sotp.upsideBasePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  vs 现价 {sotp.upsideBasePct >= 0 ? '+' : ''}
                  {sotp.upsideBasePct.toFixed(1)}%
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
                <div className="text-xs text-slate-400">Bull 乐观每股价值</div>
                <div className="mt-1 font-mono-num text-xl font-bold text-emerald-300">
                  ${sotp.bullPerShare.toFixed(2)}
                </div>
                <div
                  className={`mt-0.5 font-mono-num text-xs ${
                    sotp.upsideBullPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  vs 现价 {sotp.upsideBullPct >= 0 ? '+' : ''}
                  {sotp.upsideBullPct.toFixed(1)}%
                </div>
              </div>
            </div>

            <div className="h-[230px] w-full rounded-xl border border-slate-800 bg-slate-900/40 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sotp.segments}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 16, bottom: 4 }}
                >
                  <CartesianGrid stroke="rgba(148,163,184,0.08)" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    tickFormatter={(v: number) => `$${v.toFixed(0)}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={118}
                    tick={{ fill: '#cbd5e1', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b111d',
                      borderColor: 'rgba(148,163,184,0.25)',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                    formatter={(val) => [
                      typeof val === 'number' ? `$${val.toFixed(2)} / 股` : String(val ?? ''),
                      '每股贡献',
                    ]}
                  />
                  <Bar dataKey="perShare" radius={[0, 4, 4, 0]}>
                    {sotp.segments.map((seg) => (
                      <Cell key={seg.name} fill={seg.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              {sotp.segments.map((seg) => (
                <div
                  key={seg.name}
                  className="rounded-lg border border-slate-800/80 bg-slate-900/50 px-2.5 py-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 truncate">{seg.name}</span>
                    <span className="font-mono-num font-semibold text-slate-100">
                      ${seg.perShare.toFixed(1)}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 truncate mt-0.5">{seg.note}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Reverse DCF */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Reverse DCF（反推当前股价隐含的 10 年复合增速预期）
              </h2>
              <p className="text-xs text-slate-400">
                不靠调参自嗨，直接检查现价 ${livePrice.toFixed(2)} 在当前折现率下对未来盈利增长的索取有多高
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={reverseDcfInputs.linkWaccToTreasury}
              onChange={(e) => {
                const checked = e.target.checked;
                onChangeReverseDcfInputs({
                  ...reverseDcfInputs,
                  linkWaccToTreasury: checked,
                  waccPct: checked
                    ? Number((treasury10YPct + 4.5).toFixed(1))
                    : reverseDcfInputs.waccPct,
                });
              }}
              className="accent-sky-400"
            />
            WACC 自动锚定 10Y 美债 ({treasury10YPct.toFixed(2)}%) + 4.5% 风险溢价
          </label>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">折现率 WACC</span>
                <span className="font-mono-num font-bold text-sky-300">
                  {reverseDcfInputs.waccPct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={7.0}
                max={12.5}
                step={0.1}
                disabled={reverseDcfInputs.linkWaccToTreasury}
                value={reverseDcfInputs.waccPct}
                onChange={(e) =>
                  onChangeReverseDcfInputs({
                    ...reverseDcfInputs,
                    waccPct: Number(e.target.value),
                  })
                }
                className="w-full disabled:opacity-50"
              />
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">10 年后永续增长率 (g)</span>
                <span className="font-mono-num font-bold text-emerald-300">
                  {reverseDcfInputs.terminalGrowthPct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={2.0}
                max={4.5}
                step={0.1}
                value={reverseDcfInputs.terminalGrowthPct}
                onChange={(e) =>
                  onChangeReverseDcfInputs({
                    ...reverseDcfInputs,
                    terminalGrowthPct: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-300">基准 Owner Earnings ($B)</span>
                <span className="font-mono-num font-bold text-teal-300">
                  ${reverseDcfInputs.baseOwnerEarningsB.toFixed(0)}B
                </span>
              </div>
              <input
                type="range"
                min={80}
                max={150}
                step={2}
                value={reverseDcfInputs.baseOwnerEarningsB}
                onChange={(e) =>
                  onChangeReverseDcfInputs({
                    ...reverseDcfInputs,
                    baseOwnerEarningsB: Number(e.target.value),
                  })
                }
                className="w-full"
              />
              <div className="text-[10px] text-slate-500 mt-1">
                默认 $112B = 正常化 OCF (~$190B) - 维持性 CapEx (~$48B) - SBC (~$30B)
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
                <div className="text-xs text-slate-400">市场隐含 10Y CAGR</div>
                <div className="mt-1 font-mono-num text-2xl font-bold text-white">
                  {reverseDcf.impliedCagr10YPct.toFixed(1)}%
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">现价需要达到的年化增速</div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
                <div className="text-xs text-slate-400">预期可实现 CAGR</div>
                <div className="mt-1 font-mono-num text-2xl font-bold text-sky-300">
                  {reverseDcf.expectedGrowthPct.toFixed(1)}%
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">一致预期盈利复合增速</div>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <div className="text-xs text-emerald-300">安全边际剪刀差</div>
                <div
                  className={`mt-1 font-mono-num text-2xl font-bold ${
                    reverseDcf.growthSpreadPct >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  {reverseDcf.growthSpreadPct >= 0 ? '+' : ''}
                  {reverseDcf.growthSpreadPct.toFixed(1)}%
                </div>
                <div className="text-[11px] text-emerald-200/80 mt-0.5">
                  {reverseDcf.marginOfSafetyLabel}
                </div>
              </div>
            </div>

            {/* Sensitivity Table */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
              <div className="text-xs font-medium text-slate-300 mb-2">
                WACC × 永续增长率 敏感度矩阵（单元格为反推 10Y 隐含 CAGR）
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs font-mono-num">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-800">
                      <th className="py-1.5 text-left">WACC \ g</th>
                      {reverseDcf.sensitivityMatrix[0]?.cells.map((c) => (
                        <th key={c.terminalGrowthPct} className="py-1.5">
                          g = {c.terminalGrowthPct.toFixed(1)}%
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reverseDcf.sensitivityMatrix.map((row) => (
                      <tr key={row.waccPct} className="border-b border-slate-800/60 last:border-0">
                        <td className="py-2 text-left text-slate-400">
                          {row.waccPct.toFixed(1)}%
                        </td>
                        {row.cells.map((cell) => {
                          const isCenter =
                            Math.abs(row.waccPct - reverseDcfInputs.waccPct) < 0.05 &&
                            Math.abs(cell.terminalGrowthPct - reverseDcfInputs.terminalGrowthPct) <
                              0.05;
                          const spread = reverseDcf.expectedGrowthPct - cell.impliedCagrPct;
                          return (
                            <td
                              key={cell.terminalGrowthPct}
                              className={`py-2 rounded ${
                                isCenter
                                  ? 'bg-sky-500/20 text-white font-bold'
                                  : spread >= 3
                                    ? 'text-emerald-300'
                                    : spread < 0
                                      ? 'text-rose-300'
                                      : 'text-slate-200'
                              }`}
                            >
                              {cell.impliedCagrPct.toFixed(1)}%
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Big Tech Peer Comparison */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Big Tech 实时估值横向对比（实时股价 × NTM 一致预期）
            </h2>
          </div>
          <span className="text-xs text-slate-500">按实时拉取价格动态重算</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 px-3">标的</th>
                <th className="py-2.5 px-3 text-right">实时股价</th>
                <th className="py-2.5 px-3 text-right">日涨跌</th>
                <th className="py-2.5 px-3 text-right">市值 ($T)</th>
                <th className="py-2.5 px-3 text-right">Forward P/E</th>
                <th className="py-2.5 px-3 text-right">EV / NTM EBIT</th>
                <th className="py-2.5 px-3 text-right">3Y EPS CAGR</th>
                <th className="py-2.5 px-3 text-right">PEG</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono-num">
              {peers.map((row) => (
                <tr
                  key={row.symbol}
                  className={row.isTarget ? 'bg-sky-500/10 text-white' : 'hover:bg-slate-900/50'}
                >
                  <td className="py-2.5 px-3 font-sans">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-slate-100">{row.symbol}</span>
                      <span className="text-slate-400">{row.name}</span>
                      {row.isTarget && (
                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                          本观察台
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right">${row.price.toFixed(2)}</td>
                  <td
                    className={`py-2.5 px-3 text-right ${
                      row.changePercent >= 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {row.changePercent >= 0 ? '+' : ''}
                    {row.changePercent.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-3 text-right">${(row.marketCapB / 1000).toFixed(2)}T</td>
                  <td className="py-2.5 px-3 text-right font-semibold">{row.forwardPe.toFixed(1)}x</td>
                  <td className="py-2.5 px-3 text-right">{row.evToNtmEbit.toFixed(1)}x</td>
                  <td className="py-2.5 px-3 text-right text-sky-300">
                    {row.epsCagr3Y.toFixed(1)}%
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-semibold ${
                      row.peg <= 1.25 ? 'text-emerald-300' : 'text-slate-200'
                    }`}
                  >
                    {row.peg.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
