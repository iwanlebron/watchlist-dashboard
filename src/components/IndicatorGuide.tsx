import type { FearGreedItem, MacroAnchorItem } from './OverviewHub';

type Tone = 'emerald' | 'teal' | 'amber' | 'orange' | 'rose' | 'slate';

interface Band {
  max: number;
  range: string;
  label: string;
  desc: string;
  tone: Tone;
}

interface GuideDef {
  key: string;
  title: string;
  value: number | null;
  format: (v: number) => string;
  bands: Band[];
  note: string;
}

const TONE_CLASS: Record<Tone, string> = {
  emerald: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/25',
  teal: 'bg-teal-500/12 text-teal-500 border-teal-500/25',
  amber: 'bg-amber-500/12 text-amber-500 border-amber-500/25',
  orange: 'bg-orange-500/12 text-orange-500 border-orange-500/25',
  rose: 'bg-rose-500/12 text-rose-500 border-rose-500/25',
  slate: 'bg-[var(--surface-subtle)] text-[var(--text-muted)] border-[var(--border-subtle)]',
};

const FEAR_GREED_BANDS: Band[] = [
  {
    max: 24,
    range: '≤24',
    label: '极度恐慌',
    desc: '市场极度悲观，历史上常是分批布局的观察区（反向指标）',
    tone: 'emerald',
  },
  {
    max: 44,
    range: '25–44',
    label: '恐慌',
    desc: '情绪偏弱，可小仓位分批，不急于重仓',
    tone: 'teal',
  },
  {
    max: 55,
    range: '45–55',
    label: '中性',
    desc: '多空均衡，按计划持有即可',
    tone: 'amber',
  },
  {
    max: 75,
    range: '56–75',
    label: '贪婪',
    desc: '情绪偏热，避免追高，控制新增仓位',
    tone: 'orange',
  },
  {
    max: Infinity,
    range: '>75',
    label: '极度贪婪',
    desc: '市场过热，可考虑分批止盈或降低仓位',
    tone: 'rose',
  },
];

function findBandIndex(bands: Band[], value: number | null): number {
  if (value === null || !Number.isFinite(value)) return -1;
  return bands.findIndex((b) => value <= b.max);
}

interface IndicatorGuideProps {
  usStock: FearGreedItem;
  crypto: FearGreedItem;
  macro: {
    us10y: MacroAnchorItem;
    vix: MacroAnchorItem;
    dxy: MacroAnchorItem;
    btc: MacroAnchorItem;
    spx: MacroAnchorItem;
    ndx: MacroAnchorItem;
    hyg: MacroAnchorItem;
    irx: MacroAnchorItem;
    hsi: MacroAnchorItem;
  };
  loading: boolean;
}

export function IndicatorGuide({ usStock, crypto, macro, loading }: IndicatorGuideProps) {
  const guides: GuideDef[] = [
    {
      key: 'usStock',
      title: '美股恐慌贪婪 (CNN)',
      value: usStock.value,
      format: (v) => String(Math.round(v)),
      bands: FEAR_GREED_BANDS,
      note: '0–100，越低越恐慌；常作反向参考：别人恐惧时贪婪。',
    },
    {
      key: 'crypto',
      title: '加密恐慌贪婪 (Alternative.me)',
      value: crypto.value,
      format: (v) => String(Math.round(v)),
      bands: FEAR_GREED_BANDS,
      note: '加密情绪对 CRCL 影响直接；波动远大于美股。',
    },
    {
      key: 'us10y',
      title: '10Y 美债收益率',
      value: macro.us10y.price,
      format: (v) => `${v.toFixed(2)}%`,
      bands: [
        {
          max: 3.99,
          range: '≤3.99%',
          label: '偏低',
          desc: '无风险利率低，对成长/科技股估值友好；但 CRCL 储备利息收入下降',
          tone: 'emerald',
        },
        {
          max: 4.5,
          range: '4.00–4.50%',
          label: '中性',
          desc: '估值压力适中',
          tone: 'amber',
        },
        {
          max: Infinity,
          range: '>4.50%',
          label: '偏高',
          desc: '压制科技股估值（GOOG 等）；CRCL 利息收入受益',
          tone: 'rose',
        },
      ],
      note: '科技股估值的「分母」；上行越快对成长股越不利。',
    },
    {
      key: 'vix',
      title: 'VIX 波动率',
      value: macro.vix.price,
      format: (v) => v.toFixed(2),
      bands: [
        {
          max: 14.99,
          range: '<15',
          label: '安逸',
          desc: '市场自满，警惕突发回调',
          tone: 'orange',
        },
        {
          max: 24.99,
          range: '15–25',
          label: '常态',
          desc: '正常波动区间',
          tone: 'amber',
        },
        {
          max: 30,
          range: '25–30',
          label: '高波',
          desc: '恐慌升温，留意左侧分批机会',
          tone: 'teal',
        },
        {
          max: Infinity,
          range: '>30',
          label: '极端恐慌',
          desc: '恐慌宣泄，历史上常接近阶段底部，但需控制仓位',
          tone: 'emerald',
        },
      ],
      note: '标普 500 未来 30 天隐含波动率，盘中实时。',
    },
    {
      key: 'dxy',
      title: '美元指数 DXY',
      value: macro.dxy.price,
      format: (v) => v.toFixed(2),
      bands: [
        {
          max: 99.99,
          range: '<100',
          label: '弱美元',
          desc: '全球流动性宽松，利好港股（腾讯）与加密资产',
          tone: 'emerald',
        },
        {
          max: 105,
          range: '100–105',
          label: '中性',
          desc: '影响有限',
          tone: 'amber',
        },
        {
          max: Infinity,
          range: '>105',
          label: '强美元',
          desc: '资金回流美国，压制港股与风险资产',
          tone: 'rose',
        },
      ],
      note: '美元越强，新兴市场与加密越承压。',
    },
    {
      key: 'btc',
      title: 'BTC 日涨跌',
      value: macro.btc.changePct,
      format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`,
      bands: [
        {
          max: -5,
          range: '≤-5%',
          label: '大跌',
          desc: '加密普跌，CRCL 当日大概率承压',
          tone: 'emerald',
        },
        {
          max: -1.5,
          range: '-5% ~ -1.5%',
          label: '走弱',
          desc: '情绪偏弱',
          tone: 'teal',
        },
        {
          max: 1.5,
          range: '-1.5% ~ +1.5%',
          label: '平稳',
          desc: '影响有限',
          tone: 'slate',
        },
        {
          max: 5,
          range: '+1.5% ~ +5%',
          label: '走强',
          desc: '风险偏好回升，利好 CRCL',
          tone: 'orange',
        },
        {
          max: Infinity,
          range: '>+5%',
          label: '大涨',
          desc: '加密情绪高涨，CRCL 通常同步走强',
          tone: 'rose',
        },
      ],
      note: 'CRCL 与加密市场 Beta 高度相关。',
    },
    {
      key: 'spx',
      title: '标普 500 偏离 MA200',
      value: macro.spx.vsMa200Pct ?? null,
      format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`,
      bands: [
        {
          max: -5,
          range: '≤-5%',
          label: '熊市通道',
          desc: '价格明显运行在 200 日牛熊线下方，谨防熊市下跌中继',
          tone: 'emerald',
        },
        {
          max: 0,
          range: '-5% ~ 0%',
          label: '跌破牛熊线',
          desc: '刚跌破 200 日均线，中期趋势转弱，警惕二次探底',
          tone: 'teal',
        },
        {
          max: 5,
          range: '0% ~ +5%',
          label: '牛线之上',
          desc: '维持多头结构，回调多属正常震荡',
          tone: 'amber',
        },
        {
          max: Infinity,
          range: '>+5%',
          label: '强势牛市',
          desc: '趋势强劲，注意乖离率过大后的短线回踩',
          tone: 'rose',
        },
      ],
      note: '200 日均线是华尔街公认的牛熊分界线，比短期情绪更能识别真熊市。',
    },
    {
      key: 'ndx',
      title: '纳指 100 52W 回撤',
      value: macro.ndx.drawdown52wPct ?? null,
      format: (v) => `${v.toFixed(2)}%`,
      bands: [
        {
          max: -20,
          range: '≤-20%',
          label: '技术性熊市',
          desc: '已跌超 20% 步入技术熊市，需严格控制仓位节奏与现金底线',
          tone: 'emerald',
        },
        {
          max: -10,
          range: '-20% ~ -10%',
          label: '深度修正',
          desc: '处于 10%–20% 修正区间，波动加剧，分清回调还是熊市初段',
          tone: 'teal',
        },
        {
          max: -5,
          range: '-10% ~ -5%',
          label: '常规回调',
          desc: '牛市常见 5%–10% 级别的正常回撤',
          tone: 'amber',
        },
        {
          max: Infinity,
          range: '>-5%',
          label: '贴近新高',
          desc: '处于阶段高位区，追高盈亏比下降',
          tone: 'rose',
        },
      ],
      note: '衡量科技股整体水位深度，GOOG 与成长股受纳指贝塔影响极大。',
    },
    {
      key: 'hyg',
      title: '高收益债 HYG 偏离 MA200',
      value: macro.hyg.vsMa200Pct ?? null,
      format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`,
      bands: [
        {
          max: -6,
          range: '≤-6%',
          label: '流动性危机',
          desc: '企业信用债显著抛售，警惕系统性熊市与流动性踩踏',
          tone: 'emerald',
        },
        {
          max: -3,
          range: '-6% ~ -3%',
          label: '信用承压',
          desc: '机构风险偏好收缩，股市难言安全企稳',
          tone: 'teal',
        },
        {
          max: 0,
          range: '-3% ~ 0%',
          label: '轻度收紧',
          desc: '信用环境偏谨慎，需观察是否继续走弱',
          tone: 'amber',
        },
        {
          max: Infinity,
          range: '>0%',
          label: '信用宽松',
          desc: '企业融资与信用利差健康，未现系统性流动性风险',
          tone: 'rose',
        },
      ],
      note: '垃圾债 ETF 对信用危机比股市更敏感，HYG 企稳往往早于或同步于熊市见底。',
    },
    {
      key: 'irx',
      title: '10Y-3M 美债利差',
      value: macro.irx.spread10y3m ?? null,
      format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`,
      bands: [
        {
          max: 0,
          range: '≤0%',
          label: '曲线倒挂',
          desc: '长短端利率倒挂，历史上是经济衰退领先预警信号',
          tone: 'emerald',
        },
        {
          max: 0.5,
          range: '0% ~ +0.5%',
          label: '偏平警惕',
          desc: '倒挂解除初期或曲线偏平，仍需警惕滞后衰退冲击',
          tone: 'amber',
        },
        {
          max: 1.5,
          range: '+0.5% ~ +1.5%',
          label: '正常陡峭',
          desc: '利率曲线结构正常；同时 3M 短债直接锚定 CRCL 储备收益率',
          tone: 'teal',
        },
        {
          max: Infinity,
          range: '>+1.5%',
          label: '宽松扩张',
          desc: '短端降息空间已打开，流动性环境偏向宽松',
          tone: 'rose',
        },
      ],
      note: '美联储最看重的衰退预警利差；3M 收益率同时反映短端基准利率水平。',
    },
    {
      key: 'hsi',
      title: '恒生指数偏离 MA200',
      value: macro.hsi?.vsMa200Pct ?? null,
      format: (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`,
      bands: [
        {
          max: -8,
          range: '≤-8%',
          label: '深度磨底',
          desc: '港股明显低于 200 日牛熊线，悲观情绪宣泄，关注腾讯等核心资产左侧性价比',
          tone: 'emerald',
        },
        {
          max: 0,
          range: '-8% ~ 0%',
          label: '牛熊线下',
          desc: '运行于年线下方，港股趋势偏弱，宜分批观察外资流向与回购力度',
          tone: 'teal',
        },
        {
          max: 8,
          range: '0% ~ +8%',
          label: '多头修复',
          desc: '站稳 200 日均线，港股处于温和上行结构，按计划持有腾讯',
          tone: 'amber',
        },
        {
          max: Infinity,
          range: '>+8%',
          label: '情绪偏热',
          desc: '短线涨幅偏离年线较大，警惕获利回吐与高波动回撤',
          tone: 'rose',
        },
      ],
      note: '港股大盘牛熊分界线，直接反映外资流动性与腾讯（0700.HK）所处市场水温。',
    },
    {
      key: 'irxRate',
      title: '3M 短债收益率',
      value: macro.irx?.price ?? null,
      format: (v) => `${v.toFixed(2)}%`,
      bands: [
        {
          max: 2.995,
          range: '<3.00%',
          label: '低息宽松',
          desc: '货币环境宽松利好风险资产估值，但 CRCL 储备利息收入明显收窄',
          tone: 'emerald',
        },
        {
          max: 3.995,
          range: '3.00–3.99%',
          label: '中性偏松',
          desc: '基准利率温和，成长股估值与 CRCL 储备收益相对均衡',
          tone: 'teal',
        },
        {
          max: 4.995,
          range: '4.00–4.99%',
          label: '高位紧缩',
          desc: '短端无风险利率偏高，压制风险偏好，但 CRCL 储备利息收入丰厚',
          tone: 'amber',
        },
        {
          max: Infinity,
          range: '≥5.00%',
          label: '高息红利',
          desc: '极高短端利率，现金/短债吸引力强，CRCL 储备收益率处于高景气区',
          tone: 'rose',
        },
      ],
      note: '紧跟美联储政策利率，直接锚定 CRCL（USDC）储备资产的利息收益率上限。',
    },
  ];

  return (
    <section className="space-y-3">
      <div className="px-0.5 pt-1 text-xs font-semibold text-[var(--text-muted)]">
        指标速查 · 当前区间已高亮
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {guides.map((g) => {
          const activeIdx = findBandIndex(g.bands, g.value);
          const activeBand = activeIdx >= 0 ? g.bands[activeIdx] : null;

          return (
            <div key={g.key} className="unified-card rounded-2xl px-4 py-3.5 space-y-2 flex flex-col justify-between">
              <div className="space-y-2">
                {/* 头部行 */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {g.title}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm tabular-nums font-bold text-[var(--text-primary)]">
                      {g.value !== null ? g.format(g.value) : '—'}
                    </span>
                    {activeBand && (
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${TONE_CLASS[activeBand.tone]}`}
                      >
                        {activeBand.label}
                      </span>
                    )}
                  </div>
                </div>

                {/* 当前解读行 */}
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {activeBand ? activeBand.desc : loading ? '数据同步中' : '暂无实时数据'}
                </p>

                {/* 区间列表 */}
                <div className="space-y-0.5 pt-0.5">
                  {g.bands.map((b, idx) => {
                    const isActive = idx === activeIdx;
                    return (
                      <div
                        key={b.range}
                        className={`flex items-center gap-2 px-2 py-1 text-[11px] ${
                          isActive
                            ? 'bg-[var(--surface-subtle)] rounded-md font-semibold text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <span className="tabular-nums w-24 shrink-0">{b.range}</span>
                        <span className="truncate">{b.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 底部说明 */}
              <div className="text-[10px] text-[var(--text-faint)] pt-1 border-t border-[var(--border-subtle)]">
                {g.note}
              </div>
            </div>
          );
        })}

        {/* 全宽颜色约定小卡片 */}
        <div className="sm:col-span-2 lg:col-span-3 unified-card rounded-2xl px-4 py-3 text-[11px] text-[var(--text-muted)] leading-relaxed">
          颜色约定：价格红涨绿跌；情绪条绿=恐慌（机会）、红=贪婪（过热）。以上仅为经验参考，不构成投资建议。
        </div>
      </div>
    </section>
  );
}
