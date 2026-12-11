import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarClock, ShieldCheck } from 'lucide-react';
import {
  BUYBACK_AND_CHIPS_DATA,
  PORTFOLIO_REFERENCE_HOLDINGS,
} from '../data/tencentData';
import { computeCoreValuation, formatYi, type TtmMetrics } from '../lib/valuation';
import type {
  MarketSnapshot,
  QuarterlyFinancial,
  ValuationAssumptions,
} from '../types/financials';

interface ShareholderPortfolioTabProps {
  market: MarketSnapshot;
  ttm: TtmMetrics;
  quarters: QuarterlyFinancial[];
  assumptions: ValuationAssumptions;
}

export function ShareholderPortfolioTab({
  market,
  ttm,
  quarters,
  assumptions,
}: ShareholderPortfolioTabProps) {
  const latest = quarters[quarters.length - 1];
  const coreVal = computeCoreValuation(market, ttm, latest, assumptions);

  const totalRawPortfolio = latest.listedInvest + latest.unlistedInvest;
  const listedPct = totalRawPortfolio > 0 ? (latest.listedInvest / totalRawPortfolio) * 100 : 50;
  const unlistedPct = 100 - listedPct;

  const dividendTotalHkdYi = market.annualDividendPerShareHkd * market.sharesYi;

  return (
    <div className="space-y-5">
      {/* 顶部摘要卡片 */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">2026E 预估回购 + 分红总量</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {formatYi(market.annualBuybackEstHkdYi + dividendTotalHkdYi, 0)}
            </span>
            <span className="text-xs text-slate-400">亿港元</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            回购 {formatYi(market.annualBuybackEstHkdYi, 0)} 亿 + 股息 {formatYi(dividendTotalHkdYi, 0)} 亿（HK${market.annualDividendPerShareHkd.toFixed(2)}/股）
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">Prosus 当前持股锚定</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-white tabular-nums">
              {market.prosusStakePct.toFixed(2)}%
            </span>
            <span className="text-xs text-slate-400">（~90–92B USD）</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            持续小额减持用于回购自身股份，但仍视腾讯为最核心底层资产
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">投资组合总账面 / 公允价值</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-violet-300 tabular-nums">
              {formatYi(totalRawPortfolio, 0)}
            </span>
            <span className="text-xs text-slate-400">亿元人民币</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            折价后 {formatYi(coreVal.portfolioAdjRmbYi, 0)} 亿（占当前总市值 {coreVal.portfolioRatioPct.toFixed(1)}%）
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-4">
          <div className="text-xs text-slate-400">Q3 2026 单季回购执行</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-sky-300 tabular-nums">70</span>
            <span className="text-xs text-slate-400">亿港元（1,587 万股）</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            所购股份全部注销；受 AI CapEx 倾斜影响，回购节奏较 2024 年温和放缓
          </div>
        </div>
      </section>

      {/* 回购 vs 分红柱状图 + 投资组合净值趋势 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                股东回报演化：年度回购 vs 现金分红（亿港元）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                2024 千亿回购高峰后，2026 资本重心向 AI 算力倾斜，回购预期回落至 400–600 亿港元
              </p>
            </div>
          </div>

          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={BUYBACK_AND_CHIPS_DATA} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="year" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b111e',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [`${value ?? 0} 亿港元`, String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="buybackHkdYi" stackId="ret" name="回购注销金额" fill="#38bdf8" barSize={46} />
                <Bar
                  dataKey="dividendHkdYi"
                  stackId="ret"
                  name="现金股息总额"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  barSize={46}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3 flex items-start gap-2.5">
            <CalendarClock className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
            <div className="text-xs text-slate-300 leading-relaxed">
              <span className="font-semibold text-amber-300">回购静默期提示：</span>
              港交所规则下，年报披露前 60 天（约 1 月中旬–3 月中旬）及季报/中报前 30 天内禁止场内回购。静默期内若叠加 Prosus 常规减持，往往形成阶段性流动性波动窗口。
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                投资组合净值季报追踪（亿元人民币）
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                上市投资随二级市场波动（2025 Q3 峰值约 8,008 亿 → 2026 Q3 回调至 5,050 亿），非上市资产账面稳步增至 3,970 亿
              </p>
            </div>
          </div>

          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={quarters} margin={{ top: 8, right: 12, left: -2, bottom: 0 }}>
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
                <Line
                  type="monotone"
                  dataKey="listedInvest"
                  name="上市投资公允价值"
                  stroke="#a78bfa"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="unlistedInvest"
                  name="非上市投资账面价值"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* 上市 vs 非上市比例条 */}
          <div className="mt-3 rounded-lg border border-slate-800 bg-slate-900/60 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-violet-400" />
                最新 {latest.quarter} 投资结构占比
              </span>
              <span className="font-mono text-slate-300 tabular-nums">
                上市 {listedPct.toFixed(1)}% / 非上市 {unlistedPct.toFixed(1)}%
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="bg-violet-500" style={{ width: `${listedPct}%` }} />
              <div className="bg-sky-400" style={{ width: `${unlistedPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* 代表性投资资产池清单 */}
      <section className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              重点股权投资组合代表性锚点
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              用于定性评估上市/非上市投资折价率是否合理（汇总金额严格对齐财报附注披露值）
            </p>
          </div>
          <span className="font-mono text-xs text-violet-300 tabular-nums">
            上市 {formatYi(latest.listedInvest)} 亿 + 非上市 {formatYi(latest.unlistedInvest)} 亿 = {formatYi(totalRawPortfolio)} 亿元
          </span>
        </div>

        <div className="mt-3.5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4 font-medium">标的 / 资产池</th>
                <th className="py-2.5 pr-4 font-medium">代码</th>
                <th className="py-2.5 pr-4 font-medium">分类</th>
                <th className="py-2.5 pr-4 font-medium">核心赛道</th>
                <th className="py-2.5 pr-4 font-medium">持股状态参考</th>
                <th className="py-2.5 font-medium">在估值体系中的角色</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-slate-300">
              {PORTFOLIO_REFERENCE_HOLDINGS.map((h) => (
                <tr key={h.name} className="hover:bg-slate-900/50 transition-colors">
                  <td className="py-2.5 pr-4 font-medium text-slate-100">{h.name}</td>
                  <td className="py-2.5 pr-4 font-mono text-sky-300">{h.ticker}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        h.category === '上市核心持股'
                          ? 'bg-violet-500/15 text-violet-300 border border-violet-500/30'
                          : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                      }`}
                    >
                      {h.category}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-400">{h.sector}</td>
                  <td className="py-2.5 pr-4 text-slate-300">{h.stakeNote}</td>
                  <td className="py-2.5 text-slate-400">{h.roleInPortfolio}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
