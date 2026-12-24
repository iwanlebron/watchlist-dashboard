import type { MarketSnapshot, QuarterlyFinancial, ValuationAssumptions } from '../types/financials';

export interface TtmMetrics {
  quarterLabels: string[];
  revenueRmbYi: number;
  grossProfitRmbYi: number;
  nonIfrsOpRmbYi: number;
  nonIfrsNpRmbYi: number;
  associatesNpRmbYi: number;
  coreOpExclAssociatesRmbYi: number;
  capexRmbYi: number;
  reportedFcfRmbYi: number;
  normalizedFcfRmbYi: number;
  vasRevRmbYi: number;
  marketingRevRmbYi: number;
  fbsRevRmbYi: number;
  vasGrossProfitRmbYi: number;
  marketingGrossProfitRmbYi: number;
  fbsGrossProfitRmbYi: number;
}

export interface CoreValuationResult {
  marketCapHkdYi: number;
  marketCapRmbYi: number;
  listedAdjRmbYi: number;
  unlistedAdjRmbYi: number;
  portfolioRawRmbYi: number;
  portfolioAdjRmbYi: number;
  portfolioRatioPct: number;
  netCashRmbYi: number;
  coreImpliedCapRmbYi: number;
  coreProfitBaseRmbYi: number;
  headlinePE: number | null;
  corePE: number | null;
  dividendYieldPct: number;
  buybackYieldPct: number;
  tsrYieldPct: number;
  reportedFcfYieldPct: number;
  normalizedFcfYieldPct: number;
  coreFcfYieldPct: number | null;
  earningsYieldPct: number | null;
  coreEarningsYieldPct: number | null;
  erpVsUs10yPct: number | null;
  coreErpVsUs10yPct: number | null;
  corePePercentile5y: number;
}

export interface ScenarioValuationItem {
  key: 'bear' | 'base' | 'bull';
  label: string;
  description: string;
  coreMultiple: number;
  growthPct: number;
  discountFactorLabel: string;
  coreTargetRmbYi: number;
  totalEquityRmbYi: number;
  targetPriceHkd: number;
  upsidePct: number;
}

export interface SensitivityCell {
  pe: number;
  discountPct: number;
  targetPriceHkd: number;
  upsidePct: number;
}

export type ValuationStatus = 'strong_buy' | 'buy' | 'hold' | 'trim' | 'strong_sell';

export interface PriceActionZone {
  key: ValuationStatus;
  label: string;
  shortLabel: string;
  minPriceHkd: number | null;
  maxPriceHkd: number | null;
  triggerPriceHkd: number;
  impliedCorePe: number | null;
  distanceFromCurrentPct: number;
  suggestedPosition: string;
  actionNote: string;
  isCurrent: boolean;
}

export interface ActionDiagnosisPoint {
  label: string;
  detail: string;
  tone: 'emerald' | 'sky' | 'amber' | 'rose';
}

export interface ActionSignalResult {
  status: ValuationStatus;
  verdictLabel: string;
  shortBadge: string;
  temperatureScore: number;
  fairPriceHkd: number;
  marginOfSafetyPct: number;
  thresholds: {
    strongBuyMaxHkd: number;
    buyMaxHkd: number;
    fairPriceHkd: number;
    trimMinHkd: number;
    strongSellMinHkd: number;
  };
  zones: PriceActionZone[];
  diagnosisPoints: ActionDiagnosisPoint[];
}

/**
 * 聚合最近 4 个季度的 TTM 指标（单位：亿元人民币）
 */
export function computeTtmMetrics(quarters: QuarterlyFinancial[]): TtmMetrics {
  const sorted = quarters.slice(-4);
  const sum = (fn: (q: QuarterlyFinancial) => number) =>
    sorted.reduce((acc, q) => acc + fn(q), 0);

  const nonIfrsNpRmbYi = sum((q) => q.nonIfrsNp);
  const associatesNpRmbYi = sum((q) => q.associatesNp);

  return {
    quarterLabels: sorted.map((q) => q.quarter),
    revenueRmbYi: sum((q) => q.revenue),
    grossProfitRmbYi: sum((q) => q.grossProfit),
    nonIfrsOpRmbYi: sum((q) => q.nonIfrsOp),
    nonIfrsNpRmbYi,
    associatesNpRmbYi,
    coreOpExclAssociatesRmbYi: Math.max(0, nonIfrsNpRmbYi - associatesNpRmbYi),
    capexRmbYi: sum((q) => q.capex),
    reportedFcfRmbYi: sum((q) => q.fcf),
    normalizedFcfRmbYi: sum((q) => q.normalizedFcf),
    vasRevRmbYi: sum((q) => q.vasRev),
    marketingRevRmbYi: sum((q) => q.marketingRev),
    fbsRevRmbYi: sum((q) => q.fbsRev),
    vasGrossProfitRmbYi: sum((q) => (q.vasRev * q.vasGm) / 100),
    marketingGrossProfitRmbYi: sum((q) => (q.marketingRev * q.marketingGm) / 100),
    fbsGrossProfitRmbYi: sum((q) => (q.fbsRev * q.fbsGm) / 100),
  };
}

/**
 * 计算核心估值指标：总市值、投资组合折价、主业隐含市值、Core PE、TSR、FCF Yield、ERP
 */
export function computeCoreValuation(
  market: MarketSnapshot,
  ttm: TtmMetrics,
  latestQuarter: QuarterlyFinancial,
  assumptions: ValuationAssumptions,
): CoreValuationResult {
  const safePrice = Math.max(0.01, market.priceHkd);
  const safeShares = Math.max(0.01, market.sharesYi);
  const safeFx = Math.max(0.1, market.cnyToHkd);

  const marketCapHkdYi = safePrice * safeShares;
  const marketCapRmbYi = marketCapHkdYi / safeFx;

  const listedAdjRmbYi = latestQuarter.listedInvest * (1 - assumptions.listedDiscountPct / 100);
  const unlistedAdjRmbYi = latestQuarter.unlistedInvest * (1 - assumptions.unlistedDiscountPct / 100);
  const portfolioRawRmbYi = latestQuarter.listedInvest + latestQuarter.unlistedInvest;
  const portfolioAdjRmbYi = listedAdjRmbYi + unlistedAdjRmbYi;
  const portfolioRatioPct = marketCapRmbYi > 0 ? (portfolioAdjRmbYi / marketCapRmbYi) * 100 : 0;

  const netCashRmbYi = latestQuarter.netCash;
  const coreImpliedCapRmbYi = marketCapRmbYi - netCashRmbYi - portfolioAdjRmbYi;

  const rawCoreProfit = ttm.coreOpExclAssociatesRmbYi;
  const coreProfitBaseRmbYi = assumptions.useNormalizedAiProfit
    ? rawCoreProfit * (1 + assumptions.aiProfitAdjustPct / 100)
    : rawCoreProfit;

  const headlinePE = ttm.nonIfrsNpRmbYi > 0 ? marketCapRmbYi / ttm.nonIfrsNpRmbYi : null;
  const corePE = coreProfitBaseRmbYi > 0 ? coreImpliedCapRmbYi / coreProfitBaseRmbYi : null;

  const dividendHkdYi = market.annualDividendPerShareHkd * safeShares;
  const dividendYieldPct = (dividendHkdYi / marketCapHkdYi) * 100;
  const buybackYieldPct = (market.annualBuybackEstHkdYi / marketCapHkdYi) * 100;
  const tsrYieldPct = dividendYieldPct + buybackYieldPct;

  const reportedFcfYieldPct = (ttm.reportedFcfRmbYi / marketCapRmbYi) * 100;
  const normalizedFcfYieldPct = (ttm.normalizedFcfRmbYi / marketCapRmbYi) * 100;
  const coreFcfYieldPct =
    coreImpliedCapRmbYi > 0 ? (ttm.normalizedFcfRmbYi / coreImpliedCapRmbYi) * 100 : null;

  const earningsYieldPct = headlinePE && headlinePE > 0 ? (1 / headlinePE) * 100 : null;
  const coreEarningsYieldPct = corePE && corePE > 0 ? (1 / corePE) * 100 : null;

  const erpVsUs10yPct = earningsYieldPct !== null ? earningsYieldPct - market.us10yYieldPct : null;
  const coreErpVsUs10yPct =
    coreEarningsYieldPct !== null ? coreEarningsYieldPct - market.us10yYieldPct : null;

  // 基于 5 年 Core PE 参考区间 [7.5x, 22.5x] 计算分位近似值
  const corePePercentile5y =
    corePE === null
      ? 50
      : Math.min(100, Math.max(0, ((corePE - 7.5) / (22.5 - 7.5)) * 100));

  return {
    marketCapHkdYi,
    marketCapRmbYi,
    listedAdjRmbYi,
    unlistedAdjRmbYi,
    portfolioRawRmbYi,
    portfolioAdjRmbYi,
    portfolioRatioPct,
    netCashRmbYi,
    coreImpliedCapRmbYi,
    coreProfitBaseRmbYi,
    headlinePE,
    corePE,
    dividendYieldPct,
    buybackYieldPct,
    tsrYieldPct,
    reportedFcfYieldPct,
    normalizedFcfYieldPct,
    coreFcfYieldPct,
    earningsYieldPct,
    coreEarningsYieldPct,
    erpVsUs10yPct,
    coreErpVsUs10yPct,
    corePePercentile5y,
  };
}

/**
 * 计算 Bear / Base / Bull 三情景目标价（支持 Core PE 快捷法 与 SOTP 分部加总法）
 */
export function computeSotpScenarios(
  market: MarketSnapshot,
  ttm: TtmMetrics,
  latestQuarter: QuarterlyFinancial,
  assumptions: ValuationAssumptions,
): ScenarioValuationItem[] {
  const coreVal = computeCoreValuation(market, ttm, latestQuarter, assumptions);
  const safeShares = Math.max(0.01, market.sharesYi);
  const safeFx = Math.max(0.1, market.cnyToHkd);

  // 按 TTM 分部毛利占比近似分摊主业核心利润，作为 SOTP 精细法基数
  const totalSegmentGp =
    ttm.vasGrossProfitRmbYi + ttm.marketingGrossProfitRmbYi + ttm.fbsGrossProfitRmbYi;
  const vasShare = totalSegmentGp > 0 ? ttm.vasGrossProfitRmbYi / totalSegmentGp : 0.52;
  const mktShare = totalSegmentGp > 0 ? ttm.marketingGrossProfitRmbYi / totalSegmentGp : 0.21;
  const fbsShare = totalSegmentGp > 0 ? ttm.fbsGrossProfitRmbYi / totalSegmentGp : 0.27;

  const baseCoreProfit = coreVal.coreProfitBaseRmbYi;

  const calcPriceFromCore = (
    coreTargetRmbYi: number,
    listedDiscPct: number,
    unlistedDiscPct: number,
  ) => {
    const portAdj =
      latestQuarter.listedInvest * (1 - listedDiscPct / 100) +
      latestQuarter.unlistedInvest * (1 - unlistedDiscPct / 100);
    const totalEquityRmbYi = coreTargetRmbYi + latestQuarter.netCash + portAdj;
    const targetPriceHkd = (totalEquityRmbYi * safeFx) / safeShares;
    const upsidePct = ((targetPriceHkd - market.priceHkd) / market.priceHkd) * 100;
    return { totalEquityRmbYi, targetPriceHkd, upsidePct };
  };

  if (assumptions.method === 'sotp') {
    const growthFactor = 1 + assumptions.nextYearGrowthPct / 100;
    const baseSotpCore =
      baseCoreProfit *
      growthFactor *
      (vasShare * assumptions.sotpVasMultiple +
        mktShare * assumptions.sotpMarketingMultiple +
        fbsShare * assumptions.sotpFbsMultiple);

    const bearCore =
      baseCoreProfit *
      (1 + Math.max(-10, assumptions.nextYearGrowthPct - 6) / 100) *
      (vasShare * Math.max(8, assumptions.sotpVasMultiple - 2.5) +
        mktShare * Math.max(10, assumptions.sotpMarketingMultiple - 3.5) +
        fbsShare * Math.max(8, assumptions.sotpFbsMultiple - 3));

    const bullCore =
      baseCoreProfit *
      (1 + (assumptions.nextYearGrowthPct + 5) / 100) *
      (vasShare * (assumptions.sotpVasMultiple + 2.5) +
        mktShare * (assumptions.sotpMarketingMultiple + 4) +
        fbsShare * (assumptions.sotpFbsMultiple + 3.5));

    const bearCalc = calcPriceFromCore(
      bearCore,
      Math.min(50, assumptions.listedDiscountPct + 10),
      Math.min(60, assumptions.unlistedDiscountPct + 10),
    );
    const baseCalc = calcPriceFromCore(
      baseSotpCore,
      assumptions.listedDiscountPct,
      assumptions.unlistedDiscountPct,
    );
    const bullCalc = calcPriceFromCore(
      bullCore,
      Math.max(0, assumptions.listedDiscountPct - 10),
      Math.max(0, assumptions.unlistedDiscountPct - 10),
    );

    const blendedMultiple =
      vasShare * assumptions.sotpVasMultiple +
      mktShare * assumptions.sotpMarketingMultiple +
      fbsShare * assumptions.sotpFbsMultiple;

    return [
      {
        key: 'bear',
        label: '保守情景 (Bear)',
        description: 'AI 投入拖累利润释放 + 控股折价扩大',
        coreMultiple: Number((blendedMultiple - 2.9).toFixed(1)),
        growthPct: Math.max(-10, assumptions.nextYearGrowthPct - 6),
        discountFactorLabel: '折价 +10pct',
        coreTargetRmbYi: bearCore,
        ...bearCalc,
      },
      {
        key: 'base',
        label: '基准情景 (Base)',
        description: '当前分部 SOTP 倍数与折价参数',
        coreMultiple: Number(blendedMultiple.toFixed(1)),
        growthPct: assumptions.nextYearGrowthPct,
        discountFactorLabel: `${assumptions.listedDiscountPct}% / ${assumptions.unlistedDiscountPct}%`,
        coreTargetRmbYi: baseSotpCore,
        ...baseCalc,
      },
      {
        key: 'bull',
        label: '乐观情景 (Bull)',
        description: 'AI 与云兑现加速 + 港股流动性折价收窄',
        coreMultiple: Number((blendedMultiple + 3.2).toFixed(1)),
        growthPct: assumptions.nextYearGrowthPct + 5,
        discountFactorLabel: '折价 -10pct',
        coreTargetRmbYi: bullCore,
        ...bullCalc,
      },
    ];
  }

  // Core PE 快捷法
  const bearGrowth = Math.max(-10, assumptions.nextYearGrowthPct - 6);
  const bullGrowth = assumptions.nextYearGrowthPct + 5;
  const bearPe = Math.max(7, assumptions.targetCorePE - 3);
  const bullPe = assumptions.targetCorePE + 3;

  const bearCore = baseCoreProfit * (1 + bearGrowth / 100) * bearPe;
  const baseCore = baseCoreProfit * (1 + assumptions.nextYearGrowthPct / 100) * assumptions.targetCorePE;
  const bullCore = baseCoreProfit * (1 + bullGrowth / 100) * bullPe;

  const bearCalc = calcPriceFromCore(
    bearCore,
    Math.min(50, assumptions.listedDiscountPct + 10),
    Math.min(60, assumptions.unlistedDiscountPct + 10),
  );
  const baseCalc = calcPriceFromCore(
    baseCore,
    assumptions.listedDiscountPct,
    assumptions.unlistedDiscountPct,
  );
  const bullCalc = calcPriceFromCore(
    bullCore,
    Math.max(0, assumptions.listedDiscountPct - 10),
    Math.max(0, assumptions.unlistedDiscountPct - 10),
  );

  return [
    {
      key: 'bear',
      label: '保守情景 (Bear)',
      description: '估值压缩至悲观区间 + 投资折价扩大 10pct',
      coreMultiple: bearPe,
      growthPct: bearGrowth,
      discountFactorLabel: '折价 +10pct',
      coreTargetRmbYi: bearCore,
      ...bearCalc,
    },
    {
      key: 'base',
      label: '基准情景 (Base)',
      description: '对应右侧当前滑块设定的 Core PE 与折价参数',
      coreMultiple: assumptions.targetCorePE,
      growthPct: assumptions.nextYearGrowthPct,
      discountFactorLabel: `${assumptions.listedDiscountPct}% / ${assumptions.unlistedDiscountPct}%`,
      coreTargetRmbYi: baseCore,
      ...baseCalc,
    },
    {
      key: 'bull',
      label: '乐观情景 (Bull)',
      description: 'AI 商业化提速 + 港股情绪修复（折价收窄 10pct）',
      coreMultiple: bullPe,
      growthPct: bullGrowth,
      discountFactorLabel: '折价 -10pct',
      coreTargetRmbYi: bullCore,
      ...bullCalc,
    },
  ];
}

/**
 * Reverse DCF：反推当前主业隐含市值所对应未来 N 年 FCF 隐含复合增速（%）
 * 若边界条件不合法（如主业隐含市值为负、基准 FCF <= 0 或 WACC <= g），返回 null。
 */
export function computeReverseDcf(
  coreImpliedCapRmbYi: number,
  baseFcfRmbYi: number,
  waccPct: number,
  terminalGrowthPct: number,
  years = 5,
): number | null {
  if (
    !Number.isFinite(coreImpliedCapRmbYi) ||
    !Number.isFinite(baseFcfRmbYi) ||
    coreImpliedCapRmbYi <= 0 ||
    baseFcfRmbYi <= 0
  ) {
    return null;
  }

  const r = waccPct / 100;
  const tg = terminalGrowthPct / 100;
  if (r <= tg || years < 1) {
    return null;
  }

  const pvAtGrowth = (g: number): number => {
    let pv = 0;
    let cf = baseFcfRmbYi;
    for (let t = 1; t <= years; t += 1) {
      cf *= 1 + g;
      pv += cf / Math.pow(1 + r, t);
    }
    const terminalValue = (cf * (1 + tg)) / (r - tg);
    pv += terminalValue / Math.pow(1 + r, years);
    return pv;
  };

  let low = -0.35;
  let high = 0.5;
  const pvLow = pvAtGrowth(low);
  const pvHigh = pvAtGrowth(high);

  if (coreImpliedCapRmbYi <= pvLow) return low * 100;
  if (coreImpliedCapRmbYi >= pvHigh) return high * 100;

  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2;
    const pvMid = pvAtGrowth(mid);
    if (Math.abs(pvMid - coreImpliedCapRmbYi) < 1e-3) {
      return mid * 100;
    }
    if (pvMid < coreImpliedCapRmbYi) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return ((low + high) / 2) * 100;
}

/**
 * 5x5 估值敏感性矩阵：行 = 主业目标 PE，列 = 综合投资组合折价率
 */
export function computeSensitivityMatrix(
  market: MarketSnapshot,
  ttm: TtmMetrics,
  latestQuarter: QuarterlyFinancial,
  assumptions: ValuationAssumptions,
): {
  peSteps: number[];
  discountSteps: number[];
  rows: SensitivityCell[][];
} {
  const peSteps = [10, 12, 14, 16, 18];
  const discountSteps = [40, 30, 20, 10, 0];

  const coreVal = computeCoreValuation(market, ttm, latestQuarter, assumptions);
  const safeShares = Math.max(0.01, market.sharesYi);
  const safeFx = Math.max(0.1, market.cnyToHkd);
  const forwardCoreProfit = coreVal.coreProfitBaseRmbYi * (1 + assumptions.nextYearGrowthPct / 100);
  const rawPortfolio = latestQuarter.listedInvest + latestQuarter.unlistedInvest;

  const rows = peSteps.map((pe) =>
    discountSteps.map((discountPct) => {
      const coreTarget = forwardCoreProfit * pe;
      const portAdj = rawPortfolio * (1 - discountPct / 100);
      const equityRmbYi = coreTarget + latestQuarter.netCash + portAdj;
      const targetPriceHkd = (equityRmbYi * safeFx) / safeShares;
      const upsidePct = ((targetPriceHkd - market.priceHkd) / market.priceHkd) * 100;
      return {
        pe,
        discountPct,
        targetPriceHkd,
        upsidePct,
      };
    }),
  );

  return { peSteps, discountSteps, rows };
}

export function formatYi(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '--';
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatSignedPct(value: number | null, digits = 1): string {
  if (value === null || !Number.isFinite(value)) return '--';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * 综合判断当前股价高估/低估状态，并生成五档量化买卖点位带
 */
export function computeActionSignal(
  market: MarketSnapshot,
  ttm: TtmMetrics,
  latestQuarter: QuarterlyFinancial,
  assumptions: ValuationAssumptions,
): ActionSignalResult {
  const coreVal = computeCoreValuation(market, ttm, latestQuarter, assumptions);
  const scenarios = computeSotpScenarios(market, ttm, latestQuarter, assumptions);
  const fairPriceHkd = Math.max(1, scenarios[1]?.targetPriceHkd ?? market.priceHkd);

  const safeShares = Math.max(0.01, market.sharesYi);
  const safeFx = Math.max(0.1, market.cnyToHkd);
  const currentPrice = Math.max(0.01, market.priceHkd);

  // 保障阈值单调递减/递增关系
  const buyMargin = clamp(assumptions.buyMarginPct, 1, 45);
  const strongBuyMargin = clamp(
    Math.max(assumptions.strongBuyMarginPct, buyMargin + 5),
    6,
    60,
  );
  const trimPrem = clamp(assumptions.trimPremiumPct, 1, 50);
  const strongSellPrem = clamp(
    Math.max(assumptions.strongSellPremiumPct, trimPrem + 5),
    6,
    80,
  );

  const strongBuyMaxHkd = fairPriceHkd * (1 - strongBuyMargin / 100);
  const buyMaxHkd = fairPriceHkd * (1 - buyMargin / 100);
  const trimMinHkd = fairPriceHkd * (1 + trimPrem / 100);
  const strongSellMinHkd = fairPriceHkd * (1 + strongSellPrem / 100);

  // 反算指定港股价对应的隐含 Core PE
  const impliedCorePeAtPrice = (priceHkd: number): number | null => {
    if (coreVal.coreProfitBaseRmbYi <= 0) return null;
    const mcapRmb = (priceHkd * safeShares) / safeFx;
    const coreCapRmb = mcapRmb - coreVal.netCashRmbYi - coreVal.portfolioAdjRmbYi;
    return coreCapRmb / coreVal.coreProfitBaseRmbYi;
  };

  // 判定当前所处买卖区间（互斥且全覆盖）
  let status: ValuationStatus;
  if (currentPrice <= strongBuyMaxHkd) {
    status = 'strong_buy';
  } else if (currentPrice <= buyMaxHkd) {
    status = 'buy';
  } else if (currentPrice < trimMinHkd) {
    status = 'hold';
  } else if (currentPrice < strongSellMinHkd) {
    status = 'trim';
  } else {
    status = 'strong_sell';
  }

  const marginOfSafetyPct = ((fairPriceHkd - currentPrice) / fairPriceHkd) * 100;

  // 多因子估值温度计（0=极端低估，100=极端泡沫）
  const reverseDcfBaseFcf = assumptions.useNormalizedAiProfit
    ? ttm.normalizedFcfRmbYi
    : ttm.reportedFcfRmbYi > 0
      ? ttm.reportedFcfRmbYi
      : ttm.normalizedFcfRmbYi;
  const reverseDcfCagr = computeReverseDcf(
    coreVal.coreImpliedCapRmbYi,
    reverseDcfBaseFcf,
    assumptions.waccPct,
    assumptions.terminalGrowthPct,
    5,
  );

  const priceFactor = clamp(((currentPrice / fairPriceHkd - 0.55) / (1.45 - 0.55)) * 100, 0, 100);
  const percentileFactor = clamp(coreVal.corePePercentile5y, 0, 100);
  const erpFactor =
    coreVal.coreErpVsUs10yPct === null
      ? 50
      : clamp(100 - ((coreVal.coreErpVsUs10yPct + 1) / 9) * 100, 0, 100);
  const dcfFactor =
    reverseDcfCagr === null ? 50 : clamp(((reverseDcfCagr + 5) / 25) * 100, 0, 100);

  const temperatureScore = Math.round(
    clamp(
      0.45 * priceFactor + 0.3 * percentileFactor + 0.15 * erpFactor + 0.1 * dcfFactor,
      0,
      100,
    ),
  );

  const verdictMap: Record<ValuationStatus, { label: string; short: string }> = {
    strong_buy: { label: '极度低估 · 重仓击球区', short: '极度低估' },
    buy: { label: '显著低估 · 左侧建仓区', short: '显著低估' },
    hold: { label: '合理中枢 · 安心持有区', short: '估值合理' },
    trim: { label: '偏高区间 · 分批减仓区', short: '估值偏高' },
    strong_sell: { label: '显著高估 · 止盈警惕区', short: '显著高估' },
  };

  const zones: PriceActionZone[] = [
    {
      key: 'strong_buy',
      label: '极度低估 · 重仓击球区',
      shortLabel: '重仓买入',
      minPriceHkd: null,
      maxPriceHkd: strongBuyMaxHkd,
      triggerPriceHkd: strongBuyMaxHkd,
      impliedCorePe: impliedCorePeAtPrice(strongBuyMaxHkd),
      distanceFromCurrentPct: ((strongBuyMaxHkd - currentPrice) / currentPrice) * 100,
      suggestedPosition: '80% – 100%',
      actionNote: `折价 ≥ ${strongBuyMargin}%，主业隐含倍数极具赔率，越跌越买`,
      isCurrent: status === 'strong_buy',
    },
    {
      key: 'buy',
      label: '显著低估 · 左侧建仓区',
      shortLabel: '分批建仓',
      minPriceHkd: strongBuyMaxHkd,
      maxPriceHkd: buyMaxHkd,
      triggerPriceHkd: buyMaxHkd,
      impliedCorePe: impliedCorePeAtPrice(buyMaxHkd),
      distanceFromCurrentPct: ((buyMaxHkd - currentPrice) / currentPrice) * 100,
      suggestedPosition: '60% – 80%',
      actionNote: `安全边际 ${buyMargin}% – ${strongBuyMargin}%，适合定投或分批加仓`,
      isCurrent: status === 'buy',
    },
    {
      key: 'hold',
      label: '合理中枢 · 安心持有区',
      shortLabel: '持有观察',
      minPriceHkd: buyMaxHkd,
      maxPriceHkd: trimMinHkd,
      triggerPriceHkd: fairPriceHkd,
      impliedCorePe: impliedCorePeAtPrice(fairPriceHkd),
      distanceFromCurrentPct: ((fairPriceHkd - currentPrice) / currentPrice) * 100,
      suggestedPosition: '40% – 60%',
      actionNote: `围绕 Base 中枢 HK$${fairPriceHkd.toFixed(0)} 波动，赚取 EPS 增长与分红回购`,
      isCurrent: status === 'hold',
    },
    {
      key: 'trim',
      label: '偏高区间 · 分批减仓区',
      shortLabel: '分批减仓',
      minPriceHkd: trimMinHkd,
      maxPriceHkd: strongSellMinHkd,
      triggerPriceHkd: trimMinHkd,
      impliedCorePe: impliedCorePeAtPrice(trimMinHkd),
      distanceFromCurrentPct: ((trimMinHkd - currentPrice) / currentPrice) * 100,
      suggestedPosition: '20% – 40%',
      actionNote: `溢价 ${trimPrem}% – ${strongSellPrem}%，兑现部分估值扩张收益`,
      isCurrent: status === 'trim',
    },
    {
      key: 'strong_sell',
      label: '显著高估 · 止盈警惕区',
      shortLabel: '果断止盈',
      minPriceHkd: strongSellMinHkd,
      maxPriceHkd: null,
      triggerPriceHkd: strongSellMinHkd,
      impliedCorePe: impliedCorePeAtPrice(strongSellMinHkd),
      distanceFromCurrentPct: ((strongSellMinHkd - currentPrice) / currentPrice) * 100,
      suggestedPosition: '0% – 20%',
      actionNote: `溢价 ≥ ${strongSellPrem}%，隐含过高长期增速假设，严控回撤`,
      isCurrent: status === 'strong_sell',
    },
  ];

  // 3 条动态中文诊断
  const peDisplay = coreVal.corePE ? `${coreVal.corePE.toFixed(1)}x` : '--';
  const erpDisplay =
    coreVal.coreErpVsUs10yPct !== null ? formatSignedPct(coreVal.coreErpVsUs10yPct, 1) : '--';
  const dcfDisplay = reverseDcfCagr !== null ? formatSignedPct(reverseDcfCagr, 1) : '--';

  const valuationPoint: ActionDiagnosisPoint =
    marginOfSafetyPct >= buyMargin
      ? {
          label: '估值水位：明显低估',
          detail: `现价较 Base 合理价 HK$${fairPriceHkd.toFixed(0)} 折价 ${marginOfSafetyPct.toFixed(1)}%，主业 Core PE 仅 ${peDisplay}（处于 5 年 ${coreVal.corePePercentile5y.toFixed(0)}% 分位），具备充分安全边际。`,
          tone: 'emerald',
        }
      : marginOfSafetyPct > -trimPrem
        ? {
            label: '估值水位：处于合理中枢',
            detail: `现价较 Base 合理价偏离 ${(-marginOfSafetyPct).toFixed(1)}%，Core PE ${peDisplay}（5 年 ${coreVal.corePePercentile5y.toFixed(0)}% 分位），回报主要来自主业盈利增长与股东回报。`,
            tone: 'sky',
          }
        : {
            label: '估值水位：存在高估溢价',
            detail: `现价较 Base 合理价溢价 ${(-marginOfSafetyPct).toFixed(1)}%，Core PE 升至 ${peDisplay}，需警惕情绪透支后向合理倍数回归。`,
            tone: 'rose',
          };

  const cushionPoint: ActionDiagnosisPoint =
    (coreVal.coreErpVsUs10yPct ?? 0) >= 3.5
      ? {
          label: '性价比与隐含预期：赔率占优',
          detail: `主业相对 10Y 美债 ERP 达 ${erpDisplay}，Reverse DCF 隐含 5 年 FCF 增速仅需 ${dcfDisplay}，外资高利率约束下仍具厚实安全垫。`,
          tone: 'emerald',
        }
      : (coreVal.coreErpVsUs10yPct ?? 0) >= 1.0
        ? {
            label: '性价比与隐含预期：中性均衡',
            detail: `主业相对 10Y 美债 ERP 为 ${erpDisplay}，Reverse DCF 隐含 5 年 FCF 增速 ${dcfDisplay}，需跟踪云与 AI 广告兑现节奏。`,
            tone: 'sky',
          }
        : {
            label: '性价比与隐含预期：安全垫偏薄',
            detail: `主业 ERP 收窄至 ${erpDisplay}，市场隐含未来 5 年 FCF 复合增速达 ${dcfDisplay}，对业绩不及预期容忍度较低。`,
            tone: 'amber',
          };

  const cyclePoint: ActionDiagnosisPoint = {
    label: '当前周期锚：AI 重投入与股东回报平衡',
    detail: `2026 Q3 单季 CapEx 升至 ${latestQuarter.capex} 亿元压低短期报告 FCF，同时年内回购预期调整至 ${market.annualBuybackEstHkdYi.toFixed(0)} 亿港元（TSR ${coreVal.tsrYieldPct.toFixed(2)}%）；观察重点在混元 Hy4 与云增速（+35%）能否延续兑现。`,
    tone: latestQuarter.fcf < 0 ? 'amber' : 'sky',
  };

  return {
    status,
    verdictLabel: verdictMap[status].label,
    shortBadge: verdictMap[status].short,
    temperatureScore,
    fairPriceHkd,
    marginOfSafetyPct,
    thresholds: {
      strongBuyMaxHkd,
      buyMaxHkd,
      fairPriceHkd,
      trimMinHkd,
      strongSellMinHkd,
    },
    zones,
    diagnosisPoints: [valuationPoint, cushionPoint, cyclePoint],
  };
}
