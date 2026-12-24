import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
} from 'recharts';
import { Q3_2026_CATALYSTS } from '../data/tencentData';
import type { QuarterlyFinancial } from '../types/financials';

interface FundamentalsAiTabProps {
  quarters: QuarterlyFinancial[];
}

export function FundamentalsAiTab({ quarters }: FundamentalsAiTabProps) {
  const latest = quarters[quarters.length - 1];

  return (
    <div className="space-y-5">
      {/* 第一行：高质量增长剪刀差 + AI CapEx vs FCF */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 增速剪刀差 */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                “高质量增长”增速剪刀差（YoY %）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                观察经营杠杆释放：2025 年持续正剪刀差，2026 Q3 因 AI 训练投入阶段性收敛
              </p>
            </div>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
              最新 {latest.quarter}
            </span>
          </div>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={quarters} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="quarter" stroke="#64748b" fontSize={11} />
                <YAxis
                  stroke="#64748b"
                  fontSize={11}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111e',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [`${value ?? 0}%`, String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Line
                  type="monotone"
                  dataKey="revenueYoY"
                  name="营收 YoY"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="grossProfitYoY"
                  name="毛利 YoY"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="nonIfrsOpYoY"
                  name="Non-IFRS OP YoY"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="nonIfrsNpYoY"
                  name="Non-IFRS 净利 YoY"
                  stroke="#a78bfa"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI 资本开支与自由现金流剪刀 */}
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                AI 军备竞赛监控：CapEx vs 报告 FCF vs 正常化 FCF
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                单位：亿元人民币。2026 Q2–Q3 大额预付 GPU/算力使报告 FCF 阶段性转负
              </p>
            </div>
            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] text-amber-300 tabular-nums">
              Q3 CapEx {latest.capex} 亿
            </span>
          </div>

          <div className="mt-4 h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={quarters} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="quarter" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111e',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [`${value ?? 0} 亿元`, String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="capex" name="资本开支 CapEx" fill="#f59e0b" radius={[4, 4, 0, 0]} barSize={20} />
                <Bar dataKey="fcf" name="报告口径 FCF" fill="#38bdf8" radius={[4, 4, 0, 0]} barSize={20} />
                <Line
                  type="monotone"
                  dataKey="normalizedFcf"
                  name="正常化 FCF（参考）"
                  stroke="#34d399"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 第二行：分部营收结构 + 分部毛利率演化 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
          <h2 className="text-sm font-semibold text-slate-100">三大主业分部营收结构（亿元人民币）</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            增值服务（游戏+社交）稳固底盘，营销服务与云业务贡献边际增量
          </p>
          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quarters} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="quarter" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111e',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [`${value ?? 0} 亿元`, String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="vasRev" stackId="rev" name="增值服务 (VAS)" fill="#38bdf8" />
                <Bar dataKey="fbsRev" stackId="rev" name="金融科技与企业服务" fill="#10b981" />
                <Bar
                  dataKey="marketingRev"
                  stackId="rev"
                  name="营销服务 (广告)"
                  fill="#a78bfa"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
          <h2 className="text-sm font-semibold text-slate-100">各业务板块毛利率走势（%）</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            自研游戏占比抬升带动 VAS 毛利率站上 64%；广告因微短剧与 AI 推荐折旧回落至 52%
          </p>
          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={quarters} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="quarter" stroke="#64748b" fontSize={11} />
                <YAxis
                  domain={[45, 70]}
                  stroke="#64748b"
                  fontSize={11}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111e',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [`${value ?? 0}%`, String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Line
                  type="monotone"
                  dataKey="vasGm"
                  name="VAS 毛利率"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="marketingGm"
                  name="营销服务毛利率"
                  stroke="#a78bfa"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="fbsGm"
                  name="FBS 毛利率"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 第三行：Q3 2026 业务与 AI 催化剂观察卡 */}
      <section className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            2026 Q3 财报核心业务与 AI 观察锚点
          </h2>
          <span className="text-xs text-slate-400">2026-11-18 披露口径</span>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
          {Q3_2026_CATALYSTS.map((item) => {
            const badgeTone =
              item.tone === 'amber'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                : item.tone === 'emerald'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : item.tone === 'sky'
                    ? 'border-sky-500/30 bg-sky-500/10 text-sky-300'
                    : 'border-violet-500/30 bg-violet-500/10 text-violet-300';

            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded border px-2 py-0.5 text-[10px] font-medium ${badgeTone}`}>
                    {item.badge}
                  </span>
                </div>
                <h3 className="text-xs font-semibold text-slate-100">{item.title}</h3>
                <p className="text-xs leading-relaxed text-slate-400">{item.summary}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
