/**
 * 腾讯观察台财务与市场数据类型定义
 * 单位约定：
 * - 人民币金额统一使用亿元人民币（RmbYi）
 * - 港币金额统一使用亿港元（HkdYi）
 * - 股本统一使用亿股（sharesYi）
 * - 百分比统一使用百分数（例如 19.0 代表 19.0%）
 */

export type ValuationMethod = 'core_pe' | 'sotp';

export type TabKey = 'overview' | 'fundamentals' | 'shareholder' | 'data';

export interface MarketSnapshot {
  /** 现价（港元/股） */
  priceHkd: number;
  /** 昨收价（港元/股） */
  prevCloseHkd: number;
  /** 52 周最低价（港元/股） */
  week52LowHkd: number;
  /** 52 周最高价（港元/股） */
  week52HighHkd: number;
  /** 总股本（亿股） */
  sharesYi: number;
  /** 汇率：1 人民币兑港元（CNY/HKD） */
  cnyToHkd: number;
  /** 10 年期美债收益率（%） */
  us10yYieldPct: number;
  /** 10 年期中债收益率（%） */
  cn10yYieldPct: number;
  /** 恒生科技指数参考点位 */
  hstechLevel: number;
  /** 年度每股现金分红（港元/股） */
  annualDividendPerShareHkd: number;
  /** 当年预计回购金额（亿港元） */
  annualBuybackEstHkdYi: number;
  /** Prosus 持股比例（%） */
  prosusStakePct: number;
  /** 行情基准日期或更新时间 */
  asOfDate: string;
  /** 是否为实时抓取行情 */
  isLiveQuote: boolean;
}

export interface QuarterlyFinancial {
  /** 季度标识，例如 "2026 Q3" */
  quarter: string;
  /** 报告日期 */
  reportDate: string;
  /** 总营收（亿元人民币） */
  revenue: number;
  /** 营收同比增速（%） */
  revenueYoY: number;
  /** 毛利（亿元人民币） */
  grossProfit: number;
  /** 毛利同比增速（%） */
  grossProfitYoY: number;
  /** Non-IFRS 经营利润（亿元人民币） */
  nonIfrsOp: number;
  /** Non-IFRS 经营利润同比增速（%） */
  nonIfrsOpYoY: number;
  /** Non-IFRS 归母净利润（亿元人民币） */
  nonIfrsNp: number;
  /** Non-IFRS 归母净利润同比增速（%） */
  nonIfrsNpYoY: number;

  /** 增值服务营收（亿元人民币） */
  vasRev: number;
  /** 本土市场游戏营收（亿元人民币） */
  domesticGames: number;
  /** 国际市场游戏营收（亿元人民币） */
  intlGames: number;
  /** 社交网络营收（亿元人民币） */
  socialNetworks: number;
  /** 营销服务/广告营收（亿元人民币） */
  marketingRev: number;
  /** 金融科技及企业服务营收（亿元人民币） */
  fbsRev: number;

  /** 增值服务毛利率（%） */
  vasGm: number;
  /** 营销服务毛利率（%） */
  marketingGm: number;
  /** 金融科技及企业服务毛利率（%） */
  fbsGm: number;

  /** 资本开支 CapEx（亿元人民币） */
  capex: number;
  /** 报告口径自由现金流 FCF（亿元人民币） */
  fcf: number;
  /** 剔除大额 AI 算力预付后的正常化 FCF（亿元人民币） */
  normalizedFcf: number;
  /** 期末净现金头寸（负值代表净负债，亿元人民币） */
  netCash: number;

  /** 上市投资公司权益公允价值（亿元人民币） */
  listedInvest: number;
  /** 非上市投资账面价值（亿元人民币） */
  unlistedInvest: number;
  /** 联营及合营公司损益归属 Non-IFRS 口径估算（亿元人民币） */
  associatesNp: number;

  /** 估算字段提示 */
  estimatedFields?: string[];
  /** 财报关键备注 */
  note?: string;
}

export interface ValuationAssumptions {
  /** 估值模式：主业 Core PE 快捷法 vs 分部 SOTP 精细法 */
  method: ValuationMethod;
  /** 主业目标 PE 倍数（x） */
  targetCorePE: number;
  /** 未来 1 年主业核心利润预期增速（%） */
  nextYearGrowthPct: number;
  /** 上市投资组合控股折价率（%） */
  listedDiscountPct: number;
  /** 非上市投资组合折价率（%） */
  unlistedDiscountPct: number;
  /** 是否使用剔除一次性 AI 前期投入后的正常化利润/FCF 口径 */
  useNormalizedAiProfit: boolean;
  /** 若开启正常化，对 TTM 主业利润的调整幅度（%） */
  aiProfitAdjustPct: number;
  /** Reverse DCF 贴现率 WACC（%） */
  waccPct: number;
  /** Reverse DCF 永续增长率（%） */
  terminalGrowthPct: number;

  /** SOTP 分部目标 PE：增值服务（游戏+社交） */
  sotpVasMultiple: number;
  /** SOTP 分部目标 PE：营销服务（广告） */
  sotpMarketingMultiple: number;
  /** SOTP 分部目标 PE：金融科技与企业服务（FBS） */
  sotpFbsMultiple: number;

  /** 重仓击球安全边际阈值（低于 Base 合理价的折价 %） */
  strongBuyMarginPct: number;
  /** 左侧建仓安全边际阈值（低于 Base 合理价的折价 %） */
  buyMarginPct: number;
  /** 偏高减仓溢价阈值（高于 Base 合理价的溢价 %） */
  trimPremiumPct: number;
  /** 显著高估止盈溢价阈值（高于 Base 合理价的溢价 %） */
  strongSellPremiumPct: number;
}

export interface AnnualBuybackRecord {
  year: string;
  buybackHkdYi: number;
  dividendHkdYi: number;
  prosusEndStakePct: number;
  note: string;
}

export interface InvestmentHoldingRef {
  name: string;
  ticker: string;
  category: '上市核心持股' | '未上市战略资产';
  sector: string;
  stakeNote: string;
  roleInPortfolio: string;
}

export interface HistoricalBand {
  metric: string;
  min5y: number;
  p25: number;
  median5y: number;
  p75: number;
  max5y: number;
  unit: string;
}
