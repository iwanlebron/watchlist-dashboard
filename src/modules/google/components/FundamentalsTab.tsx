import { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Cloud, Cpu, Search, Sparkles } from 'lucide-react';
import type { BalanceSheetAndConsensus, QuarterlyFinancial } from '../types/dashboard';

interface FundamentalsTabProps {
  quarters: QuarterlyFinancial[];
  consensus: BalanceSheetAndConsensus;
}

export function FundamentalsTab({ quarters, consensus }: FundamentalsTabProps) {
  const enrichedQuarters = useMemo(() => {
    return quarters.map((q, idx) => {
      // Find same quarter 4 steps earlier for YoY calculations
      const prevYear = idx >= 4 ? quarters[idx - 4] : null;
      const revYoY = prevYear && prevYear.rev > 0 ? ((q.rev - prevYear.rev) / prevYear.rev) * 100 : null;
      const searchYoY =
        prevYear && prevYear.search > 0 ? ((q.search - prevYear.search) / prevYear.search) * 100 : null;
      const cloudYoY =
        prevYear && prevYear.cloud > 0 ? ((q.cloud - prevYear.cloud) / prevYear.cloud) * 100 : null;
      const otherServices = Number(
        Math.max(0, q.rev - q.search - q.youtubeAds - q.cloud).toFixed(2),
      );
      const cloudMarginPct = q.cloud > 0 ? Number(((q.cloudEbit / q.cloud) * 100).toFixed(1)) : 0;
      const fcf = Number((q.ocf - q.capex).toFixed(2));
      const coreEps = Number(
        ((q.operatingIncome * (1 - consensus.effectiveTaxRate)) / q.dilutedShares).toFixed(2),
      );
      const capexIntensityPct = q.rev > 0 ? Number(((q.capex / q.rev) * 100).toFixed(1)) : 0;

      return {
        ...q,
        otherServices,
        revYoY: revYoY !== null ? Number(revYoY.toFixed(1)) : null,
        searchYoY: searchYoY !== null ? Number(searchYoY.toFixed(1)) : null,
        cloudYoY: cloudYoY !== null ? Number(cloudYoY.toFixed(1)) : null,
        cloudMarginPct,
        fcf,
        coreEps,
        capexIntensityPct,
      };
    });
  }, [consensus.effectiveTaxRate, quarters]);

  const latest = enrichedQuarters[enrichedQuarters.length - 1];

  return (
    <div className="space-y-5">
      {/* Row 1: 4 Narrative Verification Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Search 护城河验证</span>
            <Search className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-white">
              ${latest.search.toFixed(2)}B
            </span>
            <span
              className={`font-mono-num text-xs font-semibold ${
                (latest.searchYoY ?? 12) >= 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              +{latest.searchYoY?.toFixed(1) ?? '12.0'}% YoY
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            {latest.quarter} 维持两位数增速，AI Overviews 推动搜索查询量创 5 年新高，暂未出现份额崩塌。
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-[#0f1623] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Google Cloud 第二曲线</span>
            <Cloud className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-emerald-300">
              ${latest.cloud.toFixed(1)}B
            </span>
            <span
              className={`font-mono-num text-xs font-semibold ${
                (latest.cloudYoY ?? 103) >= 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              +{latest.cloudYoY?.toFixed(0) ?? '103'}% YoY
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            营业利润率升至 <span className="font-mono-num text-emerald-300">{latest.cloudMarginPct}%</span>，积压订单达{' '}
            <span className="font-mono-num text-white">${consensus.cloudBacklog}B</span>。
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-[#0f1623] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>AI CapEx 投入强度</span>
            <Cpu className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-amber-300">
              ${latest.capex.toFixed(1)}B
            </span>
            <span className="font-mono-num text-xs text-slate-400">
              占营收 {latest.capexIntensityPct}%
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            FY2026 全年指引 <span className="font-mono-num text-white">{consensus.fy2026CapexGuidance}</span>，短期压制单季 FCF（${latest.fcf}B）并暂停回购。
          </p>
        </div>

        <div className="rounded-2xl border border-violet-500/30 bg-[#0f1623] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>OI&amp;E 噪音与核心盈利对比</span>
            <Sparkles className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono-num text-2xl font-bold text-white">
              ${latest.coreEps.toFixed(2)}
            </span>
            <span className="font-mono-num text-xs text-slate-400">
              vs GAAP ${latest.gaapEps.toFixed(2)}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            Q2 含 +$98B 投资收益、Q3 含 -$8.2B SpaceX 浮亏；估值必须锚定剔除 OI&amp;E 的核心经营利润。
          </p>
        </div>
      </div>

      {/* Row 2: Revenue Mix & Cloud Margin */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-1">
            季度营收结构拆解 ($B) 与同比增速
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Google Cloud 营收占比由 Q1 2025 的 13.6% 快速提升至 Q3 2026 的 24.1%
          </p>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={enrichedQuarters}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="quarter" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  tickFormatter={(v: number) => `$${v}B`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: '#38bdf8', fontSize: 11 }}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111d',
                    borderColor: 'rgba(148,163,184,0.25)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar yAxisId="left" dataKey="search" stackId="a" name="Search ($B)" fill="#38bdf8" />
                <Bar
                  yAxisId="left"
                  dataKey="youtubeAds"
                  stackId="a"
                  name="YouTube Ads ($B)"
                  fill="#fb7185"
                />
                <Bar yAxisId="left" dataKey="cloud" stackId="a" name="Google Cloud ($B)" fill="#34d399" />
                <Bar
                  yAxisId="left"
                  dataKey="otherServices"
                  stackId="a"
                  name="订阅/网络/其他 ($B)"
                  fill="#64748b"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="revYoY"
                  name="总营收 YoY (%)"
                  stroke="#facc15"
                  strokeWidth={2}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-1">
            Google Cloud 季度营收 ($B) 与营业利润率 (%)
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            验证 AI 算力需求是否转化为经营杠杆：利润率从 17.8% 连续爬坡至 36.2%
          </p>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={enrichedQuarters}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="quarter" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  tickFormatter={(v: number) => `$${v}B`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 45]}
                  tick={{ fill: '#34d399', fontSize: 11 }}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111d',
                    borderColor: 'rgba(148,163,184,0.25)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="cloud"
                  name="Cloud 营收 ($B)"
                  fill="#0ea5e9"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="left"
                  dataKey="cloudEbit"
                  name="Cloud EBIT ($B)"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cloudMarginPct"
                  name="Cloud 营业利润率 (%)"
                  stroke="#34d399"
                  strokeWidth={2.5}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: OCF vs CapEx & GAAP vs Core EPS */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-1">
            OCF vs AI CapEx 与自由现金流剪刀差 ($B)
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            CapEx 从 $17.2B 攀升至 $51.4B，导致表观 FCF 在 Q3 2026 暂时转负 (-$9.1B)
          </p>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={enrichedQuarters}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="quarter" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  tickFormatter={(v: number) => `$${v}B`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111d',
                    borderColor: 'rgba(148,163,184,0.25)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine y={0} stroke="rgba(148,163,184,0.35)" />
                <Bar dataKey="ocf" name="经营现金流 OCF ($B)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="capex" name="资本开支 CapEx ($B)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Line
                  type="monotone"
                  dataKey="fcf"
                  name="自由现金流 FCF ($B)"
                  stroke="#fb7185"
                  strokeWidth={2.2}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
          <h3 className="text-sm font-semibold text-slate-100 mb-1">
            GAAP EPS vs 核心经营 EPS（剔除 OI&amp;E 股权损益）
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            避免被非经营性投资公允价值波动误导估值倍数
          </p>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={enrichedQuarters}>
                <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="quarter" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  tickFormatter={(v: number) => `$${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111d',
                    borderColor: 'rgba(148,163,184,0.25)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="gaapEps" name="GAAP EPS ($)" fill="#64748b" radius={[4, 4, 0, 0]} />
                <Line
                  type="monotone"
                  dataKey="coreEps"
                  name="Core Operating EPS ($)"
                  stroke="#34d399"
                  strokeWidth={2.5}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: Full 7-Quarter Financial Table */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <h3 className="text-sm font-semibold text-slate-100 mb-3">
          Alphabet 季度核心财务明细表（单位：$B，EPS 为 $/股）
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs font-mono-num">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 px-2 text-left">季度</th>
                <th className="py-2 px-2">总营收</th>
                <th className="py-2 px-2">Search</th>
                <th className="py-2 px-2">YouTube</th>
                <th className="py-2 px-2">Cloud</th>
                <th className="py-2 px-2">Cloud 利润率</th>
                <th className="py-2 px-2">营业利润</th>
                <th className="py-2 px-2">OCF</th>
                <th className="py-2 px-2">CapEx</th>
                <th className="py-2 px-2">FCF</th>
                <th className="py-2 px-2">SBC</th>
                <th className="py-2 px-2">回购</th>
                <th className="py-2 px-2">Core EPS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {enrichedQuarters.map((q) => (
                <tr key={q.quarter} className="hover:bg-slate-900/50">
                  <td className="py-2 px-2 text-left font-sans font-medium text-slate-200">
                    {q.quarter}
                    {q.note && (
                      <div className="text-[10px] font-normal text-slate-500">{q.note}</div>
                    )}
                  </td>
                  <td className="py-2 px-2 text-white font-semibold">${q.rev.toFixed(2)}</td>
                  <td className="py-2 px-2 text-sky-300">${q.search.toFixed(2)}</td>
                  <td className="py-2 px-2">${q.youtubeAds.toFixed(2)}</td>
                  <td className="py-2 px-2 text-emerald-300">${q.cloud.toFixed(2)}</td>
                  <td className="py-2 px-2 text-emerald-400">{q.cloudMarginPct.toFixed(1)}%</td>
                  <td className="py-2 px-2">${q.operatingIncome.toFixed(2)}</td>
                  <td className="py-2 px-2">${q.ocf.toFixed(2)}</td>
                  <td className="py-2 px-2 text-amber-300">${q.capex.toFixed(2)}</td>
                  <td
                    className={`py-2 px-2 ${q.fcf >= 0 ? 'text-slate-200' : 'text-emerald-400'}`}
                  >
                    ${q.fcf.toFixed(2)}
                  </td>
                  <td className="py-2 px-2 text-slate-400">${q.sbc.toFixed(2)}</td>
                  <td className="py-2 px-2">${q.buybacks.toFixed(2)}</td>
                  <td className="py-2 px-2 text-teal-300 font-semibold">${q.coreEps.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
