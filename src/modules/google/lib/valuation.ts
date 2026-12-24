import type {
  BalanceSheetAndConsensus,
  MarketSnapshotResponse,
  PeerBaseline,
  QuarterlyFinancial,
  ReverseDcfInputs,
  SotpInputs,
} from '../types/dashboard';
import type { TechnicalSummary } from './technicals';

export interface CoreValuationMetrics {
  livePrice: number;
  marketCapB: number;
  cashTotalB: number;
  netCashTotalB: number;
  netCashExEquityB: number;
  enterpriseValueB: number;
  ttmRevenueB: number;
  ttmOperatingIncomeB: number;
  ttmGaapNetIncomeB: number;
  ttmGaapEps: number;
  ttmCoreOperatingEps: number;
  ttmOcfB: number;
  ttmCapexB: number;
  ttmFcfB: number;
  ttmSbcB: number;
  ttmBuybacksB: number;
  ttmOwnerEarningsB: number;
  forwardPe: number;
  coreOperatingPe: number;
  evToTtmEbit: number;
  evToNtmEbit: number;
  pegRatio: number;
  ocfYieldPct: number;
  reportedFcfYieldPct: number;
  ownerEarningsYieldPct: number;
  netShareholderYieldPct: number;
  earningsYieldPct: number;
  erpPct: number;
  relativePeVsSp500: number;
  ntmOperatingIncomeB: number;
}

export interface SotpSegmentBreakdown {
  name: string;
  valueB: number;
  perShare: number;
  note: string;
  color: string;
}

export interface SotpResult {
  bearPerShare: number;
  basePerShare: number;
  bullPerShare: number;
  baseEnterpriseValueB: number;
  baseEquityValueB: number;
  upsideBearPct: number;
  upsideBasePct: number;
  upsideBullPct: number;
  segments: SotpSegmentBreakdown[];
}

export interface ReverseDcfResult {
  impliedCagr10YPct: number;
  expectedGrowthPct: number;
  growthSpreadPct: number; // expected - implied (>0 means margin of safety)
  pvExplicit10YB: number;
  pvTerminalB: number;
  marginOfSafetyLabel: '充裕安全边际' | '温和安全边际' | '预期接近合理' | '隐含预期偏高';
  sensitivityMatrix: Array<{
    waccPct: number;
    cells: Array<{ terminalGrowthPct: number; impliedCagrPct: number }>;
  }>;
}

export interface ValuationZone {
  id: 'strong_buy' | 'accumulate' | 'fair' | 'trim' | 'bubble';
  label: string;
  shortLabel: string;
  minPrice: number | null;
  maxPrice: number | null;
  description: string;
  actionHint: string;
  color: 'emerald' | 'teal' | 'sky' | 'amber' | 'rose';
}

export interface TimingSignal {
  id: string;
  label: string;
  valueText: string;
  status: 'bullish' | 'neutral' | 'caution';
  detail: string;
}

export interface ValuationVerdict {
  temperatureScore: number; // 0 (deep value) - 100 (bubble)
  rateAdjustedFairPe: number;
  blendedFairValue: number;
  fairValueUpsidePct: number;
  currentZone: ValuationZone;
  zones: ValuationZone[];
  nextBuyTriggerPrice: number | null;
  nextSellTriggerPrice: number | null;
  distanceToNextBuyPct: number | null;
  distanceToNextSellPct: number | null;
  actionHeadline: string;
  actionSummary: string;
  signals: TimingSignal[];
}

export interface PeerComparisonRow {
  symbol: 'GOOG' | 'MSFT' | 'META' | 'AMZN' | 'AAPL';
  name: string;
  price: number;
  changePercent: number;
  marketCapB: number;
  forwardPe: number;
  evToNtmEbit: number;
  epsCagr3Y: number;
  peg: number;
  revenueGrowthYoY: number;
  isTarget: boolean;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function computeCoreMetrics(
  livePrice: number,
  treasury10YPct: number,
  quarters: QuarterlyFinancial[],
  consensus: BalanceSheetAndConsensus,
): CoreValuationMetrics {
  const recent4 = quarters.slice(-4);
  const ttmRevenueB = recent4.reduce((s, q) => s + q.rev, 0);
  const ttmOperatingIncomeB = recent4.reduce((s, q) => s + q.operatingIncome, 0);
  const ttmGaapNetIncomeB = recent4.reduce((s, q) => s + q.gaapNetIncome, 0);
  const ttmOcfB = recent4.reduce((s, q) => s + q.ocf, 0);
  const ttmCapexB = recent4.reduce((s, q) => s + q.capex, 0);
  const ttmSbcB = recent4.reduce((s, q) => s + q.sbc, 0);
  const ttmBuybacksB = recent4.reduce((s, q) => s + q.buybacks, 0);

  const shares = consensus.dilutedShares;
  const marketCapB = livePrice * shares;
  const cashTotalB = consensus.cashAndMarketableDebt + consensus.marketableEquity;
  const netCashTotalB = cashTotalB - consensus.totalDebt;
  const netCashExEquityB = consensus.cashAndMarketableDebt - consensus.totalDebt;
  const enterpriseValueB = Math.max(1, marketCapB - netCashTotalB);

  const ttmGaapEps = shares > 0 ? ttmGaapNetIncomeB / shares : 0;
  const ttmCoreOperatingEps =
    shares > 0 ? (ttmOperatingIncomeB * (1 - consensus.effectiveTaxRate)) / shares : 0;

  // Approximate NTM consolidated operating income using Services + Cloud (28% steady margin) - Corporate
  const ntmCloudEbitEst = consensus.ntmCloudRevenue * 0.34;
  const ntmOperatingIncomeB = Math.max(
    ttmOperatingIncomeB,
    consensus.ntmServicesEbit + ntmCloudEbitEst - consensus.ntmCorporateCost,
  );

  const ttmFcfB = ttmOcfB - ttmCapexB;
  // Maintenance CapEx estimated at ~35% of total AI infrastructure CapEx cycle
  const maintenanceCapexB = ttmCapexB * 0.35;
  const ttmOwnerEarningsB = ttmOcfB - maintenanceCapexB - ttmSbcB;

  const forwardPe = consensus.ntmEpsConsensus > 0 ? livePrice / consensus.ntmEpsConsensus : 0;
  const coreOperatingPe = ttmCoreOperatingEps > 0 ? livePrice / ttmCoreOperatingEps : 0;
  const evToTtmEbit = ttmOperatingIncomeB > 0 ? enterpriseValueB / ttmOperatingIncomeB : 0;
  const evToNtmEbit = ntmOperatingIncomeB > 0 ? enterpriseValueB / ntmOperatingIncomeB : 0;
  const pegRatio = consensus.expectedEpsCagr3Y > 0 ? forwardPe / consensus.expectedEpsCagr3Y : 0;

  const ocfYieldPct = marketCapB > 0 ? (ttmOcfB / marketCapB) * 100 : 0;
  const reportedFcfYieldPct = marketCapB > 0 ? (ttmFcfB / marketCapB) * 100 : 0;
  const ownerEarningsYieldPct = marketCapB > 0 ? (ttmOwnerEarningsB / marketCapB) * 100 : 0;

  const annualDividendB = consensus.annualDividendPerShare * shares;
  const netShareholderYieldPct =
    marketCapB > 0 ? ((ttmBuybacksB - ttmSbcB + annualDividendB) / marketCapB) * 100 : 0;

  const earningsYieldPct = forwardPe > 0 ? (1 / forwardPe) * 100 : 0;
  const erpPct = earningsYieldPct - treasury10YPct;
  const relativePeVsSp500 = consensus.sp500ForwardPe > 0 ? forwardPe / consensus.sp500ForwardPe : 1;

  return {
    livePrice,
    marketCapB,
    cashTotalB,
    netCashTotalB,
    netCashExEquityB,
    enterpriseValueB,
    ttmRevenueB,
    ttmOperatingIncomeB,
    ttmGaapNetIncomeB,
    ttmGaapEps,
    ttmCoreOperatingEps,
    ttmOcfB,
    ttmCapexB,
    ttmFcfB,
    ttmSbcB,
    ttmBuybacksB,
    ttmOwnerEarningsB,
    forwardPe,
    coreOperatingPe,
    evToTtmEbit,
    evToNtmEbit,
    pegRatio,
    ocfYieldPct,
    reportedFcfYieldPct,
    ownerEarningsYieldPct,
    netShareholderYieldPct,
    earningsYieldPct,
    erpPct,
    relativePeVsSp500,
    ntmOperatingIncomeB,
  };
}

function evaluateSotpScenario(
  inputs: SotpInputs,
  consensus: BalanceSheetAndConsensus,
): { perShare: number; enterpriseValueB: number; equityValueB: number; segments: SotpSegmentBreakdown[] } {
  const shares = consensus.dilutedShares;
  const servicesVal = consensus.ntmServicesEbit * inputs.servicesEbitMultiple;
  const cloudVal = consensus.ntmCloudRevenue * inputs.cloudEvSalesMultiple;
  const waymoVal = inputs.waymoValuationB;
  const corporateDrag = -consensus.ntmCorporateCost * inputs.corporateCostMultiple;
  const netCashExEq = consensus.cashAndMarketableDebt - consensus.totalDebt;
  const equityPortfolio = consensus.marketableEquity * (1 - inputs.equityHaircutPct / 100);

  const enterpriseValueB = servicesVal + cloudVal + waymoVal + corporateDrag;
  const equityValueB = enterpriseValueB + netCashExEq + equityPortfolio;
  const perShare = shares > 0 ? equityValueB / shares : 0;

  const segments: SotpSegmentBreakdown[] = [
    {
      name: 'Google Services',
      valueB: servicesVal,
      perShare: servicesVal / shares,
      note: `$${consensus.ntmServicesEbit.toFixed(0)}B EBIT × ${inputs.servicesEbitMultiple.toFixed(1)}x`,
      color: '#38bdf8',
    },
    {
      name: 'Google Cloud',
      valueB: cloudVal,
      perShare: cloudVal / shares,
      note: `$${consensus.ntmCloudRevenue.toFixed(0)}B Rev × ${inputs.cloudEvSalesMultiple.toFixed(1)}x`,
      color: '#34d399',
    },
    {
      name: 'Waymo / Other Bets',
      valueB: waymoVal,
      perShare: waymoVal / shares,
      note: '自主驾驶与前沿押注独立估值',
      color: '#a78bfa',
    },
    {
      name: '净现金 (不含股权)',
      valueB: netCashExEq,
      perShare: netCashExEq / shares,
      note: `现金及债 $${consensus.cashAndMarketableDebt.toFixed(1)}B - 债务 $${consensus.totalDebt.toFixed(1)}B`,
      color: '#22d3ee',
    },
    {
      name: '战略股权投资',
      valueB: equityPortfolio,
      perShare: equityPortfolio / shares,
      note: `$${consensus.marketableEquity.toFixed(1)}B × (1 - ${inputs.equityHaircutPct}%)`,
      color: '#fbbf24',
    },
    {
      name: '总部未分配费用',
      valueB: corporateDrag,
      perShare: corporateDrag / shares,
      note: `-$${consensus.ntmCorporateCost.toFixed(1)}B × ${inputs.corporateCostMultiple.toFixed(0)}x`,
      color: '#fb7185',
    },
  ];

  return { perShare, enterpriseValueB, equityValueB, segments };
}

export function computeSOTP(
  inputs: SotpInputs,
  consensus: BalanceSheetAndConsensus,
  livePrice: number,
): SotpResult {
  const base = evaluateSotpScenario(inputs, consensus);

  const bearInputs: SotpInputs = {
    servicesEbitMultiple: Math.max(10, inputs.servicesEbitMultiple - 3.0),
    cloudEvSalesMultiple: Math.max(3, inputs.cloudEvSalesMultiple - 2.5),
    waymoValuationB: Math.max(0, inputs.waymoValuationB * 0.4),
    equityHaircutPct: Math.min(50, inputs.equityHaircutPct + 15),
    corporateCostMultiple: inputs.corporateCostMultiple + 2,
  };
  const bullInputs: SotpInputs = {
    servicesEbitMultiple: inputs.servicesEbitMultiple + 2.5,
    cloudEvSalesMultiple: inputs.cloudEvSalesMultiple + 2.5,
    waymoValuationB: Math.max(inputs.waymoValuationB * 1.4, inputs.waymoValuationB + 40),
    equityHaircutPct: Math.max(0, inputs.equityHaircutPct - 10),
    corporateCostMultiple: Math.max(8, inputs.corporateCostMultiple - 2),
  };

  const bear = evaluateSotpScenario(bearInputs, consensus);
  const bull = evaluateSotpScenario(bullInputs, consensus);

  const upsidePct = (target: number) => (livePrice > 0 ? ((target - livePrice) / livePrice) * 100 : 0);

  return {
    bearPerShare: bear.perShare,
    basePerShare: base.perShare,
    bullPerShare: bull.perShare,
    baseEnterpriseValueB: base.enterpriseValueB,
    baseEquityValueB: base.equityValueB,
    upsideBearPct: upsidePct(bear.perShare),
    upsideBasePct: upsidePct(base.perShare),
    upsideBullPct: upsidePct(bull.perShare),
    segments: base.segments,
  };
}

/**
 * Forward 10Y DCF value of equity given growth rate g10 and discount rate wacc.
 */
export function forwardDcfEquityValue(
  baseOwnerEarningsB: number,
  growth10YDecimal: number,
  waccDecimal: number,
  terminalGrowthDecimal: number,
  netCashTotalB: number,
): { totalEquityValueB: number; pvExplicit10YB: number; pvTerminalB: number } {
  const safeWacc = Math.max(waccDecimal, terminalGrowthDecimal + 0.015);
  let pvExplicit10YB = 0;
  let cf = baseOwnerEarningsB;
  for (let yr = 1; yr <= 10; yr += 1) {
    cf *= 1 + growth10YDecimal;
    pvExplicit10YB += cf / (1 + safeWacc) ** yr;
  }
  const terminalVal = (cf * (1 + terminalGrowthDecimal)) / (safeWacc - terminalGrowthDecimal);
  const pvTerminalB = terminalVal / (1 + safeWacc) ** 10;
  const totalEquityValueB = pvExplicit10YB + pvTerminalB + netCashTotalB;
  return { totalEquityValueB, pvExplicit10YB, pvTerminalB };
}

function solveImpliedCagr10Y(
  targetMarketCapB: number,
  baseOwnerEarningsB: number,
  waccPct: number,
  terminalGrowthPct: number,
  netCashTotalB: number,
): { impliedCagr10YPct: number; pvExplicit10YB: number; pvTerminalB: number } {
  const wacc = waccPct / 100;
  const gTerm = terminalGrowthPct / 100;
  let lo = -0.2;
  let hi = 0.55;

  for (let i = 0; i < 64; i += 1) {
    const mid = (lo + hi) / 2;
    const { totalEquityValueB } = forwardDcfEquityValue(
      baseOwnerEarningsB,
      mid,
      wacc,
      gTerm,
      netCashTotalB,
    );
    if (totalEquityValueB < targetMarketCapB) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const finalGrowth = (lo + hi) / 2;
  const solved = forwardDcfEquityValue(
    baseOwnerEarningsB,
    finalGrowth,
    wacc,
    gTerm,
    netCashTotalB,
  );
  return {
    impliedCagr10YPct: finalGrowth * 100,
    pvExplicit10YB: solved.pvExplicit10YB,
    pvTerminalB: solved.pvTerminalB,
  };
}

export function computeReverseDCF(
  livePrice: number,
  consensus: BalanceSheetAndConsensus,
  inputs: ReverseDcfInputs,
): ReverseDcfResult {
  const targetMarketCapB = livePrice * consensus.dilutedShares;
  const netCashTotalB =
    consensus.cashAndMarketableDebt + consensus.marketableEquity - consensus.totalDebt;

  const solved = solveImpliedCagr10Y(
    targetMarketCapB,
    inputs.baseOwnerEarningsB,
    inputs.waccPct,
    inputs.terminalGrowthPct,
    netCashTotalB,
  );

  const expectedGrowthPct = consensus.expectedEpsCagr3Y;
  const growthSpreadPct = expectedGrowthPct - solved.impliedCagr10YPct;

  let marginOfSafetyLabel: ReverseDcfResult['marginOfSafetyLabel'] = '预期接近合理';
  if (growthSpreadPct >= 5) marginOfSafetyLabel = '充裕安全边际';
  else if (growthSpreadPct >= 1.5) marginOfSafetyLabel = '温和安全边际';
  else if (growthSpreadPct <= -2.5) marginOfSafetyLabel = '隐含预期偏高';

  const waccSteps = [-1.0, -0.5, 0, 0.5, 1.0].map((d) => Number((inputs.waccPct + d).toFixed(1)));
  const gSteps = [-0.5, 0, 0.5].map((d) => Number((inputs.terminalGrowthPct + d).toFixed(1)));

  const sensitivityMatrix = waccSteps.map((w) => ({
    waccPct: w,
    cells: gSteps.map((g) => ({
      terminalGrowthPct: g,
      impliedCagrPct: solveImpliedCagr10Y(
        targetMarketCapB,
        inputs.baseOwnerEarningsB,
        w,
        g,
        netCashTotalB,
      ).impliedCagr10YPct,
    })),
  }));

  return {
    impliedCagr10YPct: solved.impliedCagr10YPct,
    expectedGrowthPct,
    growthSpreadPct,
    pvExplicit10YB: solved.pvExplicit10YB,
    pvTerminalB: solved.pvTerminalB,
    marginOfSafetyLabel,
    sensitivityMatrix,
  };
}

export function computeValuationVerdictAndZones(
  livePrice: number,
  treasury10YPct: number,
  core: CoreValuationMetrics,
  sotp: SotpResult,
  reverseDcf: ReverseDcfResult,
  technicals: TechnicalSummary,
  consensus: BalanceSheetAndConsensus,
): ValuationVerdict {
  // Adjust historical median Forward P/E (23.0x at ~4% 10Y yield) dynamically for interest rate environment
  const rateDelta = treasury10YPct - 4.0;
  const rateAdjustedFairPe = clamp(
    consensus.historical5YPeBands.median - rateDelta * 2.0,
    17.5,
    27.0,
  );
  const peAnchorPrice = consensus.ntmEpsConsensus * rateAdjustedFairPe;

  // EV/NTM EBIT fair price using historical EV/EBIT median
  const evEbitFairEvB = core.ntmOperatingIncomeB * consensus.historicalEvEbitMedian;
  const evEbitAnchorPrice =
    (evEbitFairEvB + core.netCashTotalB) / Math.max(1, consensus.dilutedShares);

  // Blended intrinsic anchor: 50% SOTP Base + 30% Rate-adjusted Forward P/E + 20% EV/EBIT median
  const blendedFairValue =
    sotp.basePerShare * 0.5 + peAnchorPrice * 0.3 + evEbitAnchorPrice * 0.2;

  const pStrongBuy = Number((blendedFairValue * 0.78).toFixed(2));
  const pAccumulate = Number((blendedFairValue * 0.92).toFixed(2));
  const pFairUpper = Number((blendedFairValue * 1.12).toFixed(2));
  const pTrimUpper = Number((blendedFairValue * 1.25).toFixed(2));

  const zones: ValuationZone[] = [
    {
      id: 'strong_buy',
      label: '极度低估 · 击球区',
      shortLabel: '击球强买区',
      minPrice: null,
      maxPrice: pStrongBuy,
      description: '相对综合公允价折价 > 22%，且隐含增速远低于基本面兑现能力。',
      actionHint: '重仓左侧分批介入，可考虑卖出虚值 Put 接货。',
      color: 'emerald',
    },
    {
      id: 'accumulate',
      label: '低估 · 分批建仓区',
      shortLabel: '建仓低估区',
      minPrice: pStrongBuy,
      maxPrice: pAccumulate,
      description: '相对公允价值折价 8%–22%，Forward P/E 低于利率调整中枢。',
      actionHint: '逢回调定投或金字塔加仓，保留部分现金等待深蹲机会。',
      color: 'teal',
    },
    {
      id: 'fair',
      label: '合理 · 安心持有区',
      shortLabel: '合理持有区',
      minPrice: pAccumulate,
      maxPrice: pFairUpper,
      description: '处于综合公允价值 -8% 至 +12% 区间，回报主要来自 EPS 复利增长。',
      actionHint: '持有底仓不动，让 Cloud 放量与盈利增长消化估值。',
      color: 'sky',
    },
    {
      id: 'trim',
      label: '偏高 · 停止加仓区',
      shortLabel: '偏高减仓区',
      minPrice: pFairUpper,
      maxPrice: pTrimUpper,
      description: '估值溢价 12%–25%，安全边际收窄，容错率下降。',
      actionHint: '停止新资金追高，可逢高分批兑现部分超配仓位或卖 Covered Call。',
      color: 'amber',
    },
    {
      id: 'bubble',
      label: '高估 · 风险警惕区',
      shortLabel: '泡沫强卖区',
      minPrice: pTrimUpper,
      maxPrice: null,
      description: '溢价 > 25%，对 CapEx 回报与宏观利率高度敏感。',
      actionHint: '显著减仓降杠杆，防范估值与盈利预测双杀。',
      color: 'rose',
    },
  ];

  let currentZone = zones[2];
  if (livePrice < pStrongBuy) currentZone = zones[0];
  else if (livePrice < pAccumulate) currentZone = zones[1];
  else if (livePrice <= pFairUpper) currentZone = zones[2];
  else if (livePrice <= pTrimUpper) currentZone = zones[3];
  else currentZone = zones[4];

  // Valuation temperature (0-100): 50 = blendedFairValue
  const ratioToFair = blendedFairValue > 0 ? livePrice / blendedFairValue : 1;
  // Map 0.65 -> 5, 1.00 -> 50, 1.35 -> 95
  const rawTemp = 50 + ((ratioToFair - 1) / 0.35) * 45;
  const temperatureScore = Math.round(clamp(rawTemp, 2, 98));

  const fairValueUpsidePct = livePrice > 0 ? ((blendedFairValue - livePrice) / livePrice) * 100 : 0;

  // Next buy/sell trigger price relative to current price
  let nextBuyTriggerPrice: number | null = null;
  if (livePrice >= pAccumulate) nextBuyTriggerPrice = pAccumulate;
  else if (livePrice >= pStrongBuy) nextBuyTriggerPrice = pStrongBuy;
  else nextBuyTriggerPrice = Number((pStrongBuy * 0.92).toFixed(2));

  let nextSellTriggerPrice: number | null = null;
  if (livePrice < pFairUpper) nextSellTriggerPrice = pFairUpper;
  else if (livePrice < pTrimUpper) nextSellTriggerPrice = pTrimUpper;
  else nextSellTriggerPrice = Number((pTrimUpper * 1.1).toFixed(2));

  const distanceToNextBuyPct =
    nextBuyTriggerPrice && livePrice > 0 ? ((nextBuyTriggerPrice - livePrice) / livePrice) * 100 : null;
  const distanceToNextSellPct =
    nextSellTriggerPrice && livePrice > 0
      ? ((nextSellTriggerPrice - livePrice) / livePrice) * 100
      : null;

  // Timing signals
  const signals: TimingSignal[] = [];

  if (technicals.ma200 !== null && technicals.ma200DeviationPct !== null) {
    const dev = technicals.ma200DeviationPct;
    signals.push({
      id: 'ma200',
      label: 'MA200 长期趋势锚',
      valueText: `$${technicals.ma200.toFixed(2)} (${dev >= 0 ? '+' : ''}${dev.toFixed(1)}%)`,
      status: dev <= 2 && dev >= -10 ? 'bullish' : dev > 20 ? 'caution' : 'neutral',
      detail:
        dev < 0
          ? '股价位于 200 日线下方，配合低估区易出现中长线左侧击球点'
          : dev > 20
            ? '偏离 200 日线较远，追高盈亏比下降'
            : '处于 200 日均线健康趋势通道内',
    });
  }

  if (technicals.weeklyRsi14 !== null) {
    const rsi = technicals.weeklyRsi14;
    signals.push({
      id: 'weekly-rsi',
      label: '周线 RSI(14) 情绪',
      valueText: `${rsi.toFixed(1)}`,
      status: rsi <= 40 ? 'bullish' : rsi >= 72 ? 'caution' : 'neutral',
      detail:
        rsi <= 40
          ? '周线进入超卖/恐慌区，适合分批低吸'
          : rsi >= 72
            ? '周线动量过热，注意短线回撤风险'
            : '周线动量处于中性区间',
    });
  }

  if (technicals.drawdown52WPct !== null && technicals.high52W !== null) {
    const dd = technicals.drawdown52WPct;
    signals.push({
      id: 'drawdown',
      label: '52 周高点回撤',
      valueText: `${dd.toFixed(1)}% (高点 $${technicals.high52W.toFixed(2)})`,
      status: dd <= -20 ? 'bullish' : dd >= -4 ? 'caution' : 'neutral',
      detail:
        dd <= -20
          ? '回撤已超 20%，历史上往往对应优质长线配置窗口'
          : '距离 52 周高点较近，需结合估值区间控制节奏',
    });
  }

  signals.push({
    id: 'erp',
    label: '股权风险溢价 (ERP)',
    valueText: `${core.erpPct >= 0 ? '+' : ''}${core.erpPct.toFixed(2)}%`,
    status: core.erpPct >= 0.8 ? 'bullish' : core.erpPct < 0 ? 'caution' : 'neutral',
    detail: `股票盈利收益率 ${core.earningsYieldPct.toFixed(2)}% vs 10Y 美债 ${treasury10YPct.toFixed(2)}%`,
  });

  const actionHeadline = `${currentZone.label} · 建议：${currentZone.shortLabel === '击球强买区' || currentZone.shortLabel === '建仓低估区' ? '分批买入 / 左侧布局' : currentZone.shortLabel === '合理持有区' ? '持有底仓 / 等待更好买点' : '停止追高 / 逢高兑现'}`;

  const actionSummary = `当前股价 $${livePrice.toFixed(2)}，对应 Forward P/E ${core.forwardPe.toFixed(1)}x（利率调整合理中枢 ${rateAdjustedFairPe.toFixed(1)}x），综合公允价值 $${blendedFairValue.toFixed(2)}（潜在空间 ${fairValueUpsidePct >= 0 ? '+' : ''}${fairValueUpsidePct.toFixed(1)}%）；Reverse DCF 反推市场仅隐含 ${reverseDcf.impliedCagr10YPct.toFixed(1)}% 年化增速，对比 ${reverseDcf.expectedGrowthPct.toFixed(1)}% 预期增速${reverseDcf.growthSpreadPct >= 0 ? '具备安全边际' : '安全边际偏薄'}。`;

  return {
    temperatureScore,
    rateAdjustedFairPe,
    blendedFairValue,
    fairValueUpsidePct,
    currentZone,
    zones,
    nextBuyTriggerPrice,
    nextSellTriggerPrice,
    distanceToNextBuyPct,
    distanceToNextSellPct,
    actionHeadline,
    actionSummary,
    signals,
  };
}

export function buildPeerComparison(
  snapshot: MarketSnapshotResponse,
  consensus: BalanceSheetAndConsensus,
  core: CoreValuationMetrics,
): PeerComparisonRow[] {
  const rows: PeerComparisonRow[] = [
    {
      symbol: 'GOOG',
      name: 'Alphabet',
      price: snapshot.googl.price,
      changePercent: snapshot.googl.changePercent,
      marketCapB: core.marketCapB,
      forwardPe: core.forwardPe,
      evToNtmEbit: core.evToNtmEbit,
      epsCagr3Y: consensus.expectedEpsCagr3Y,
      peg: core.pegRatio,
      revenueGrowthYoY: 25.0,
      isTarget: true,
    },
  ];

  const peerList: PeerBaseline[] = [
    {
      symbol: 'MSFT',
      name: 'Microsoft',
      ntmEps: 16.4,
      epsCagr3Y: 15.2,
      netCashB: 28.0,
      dilutedSharesB: 7.45,
      ntmEbitB: 142.0,
      revenueGrowthYoY: 16.0,
    },
    {
      symbol: 'META',
      name: 'Meta Platforms',
      ntmEps: 29.2,
      epsCagr3Y: 16.5,
      netCashB: 32.0,
      dilutedSharesB: 2.55,
      ntmEbitB: 84.0,
      revenueGrowthYoY: 19.0,
    },
    {
      symbol: 'AMZN',
      name: 'Amazon',
      ntmEps: 7.9,
      epsCagr3Y: 20.5,
      netCashB: 18.0,
      dilutedSharesB: 10.65,
      ntmEbitB: 98.0,
      revenueGrowthYoY: 12.5,
    },
    {
      symbol: 'AAPL',
      name: 'Apple',
      ntmEps: 8.65,
      epsCagr3Y: 10.5,
      netCashB: 45.0,
      dilutedSharesB: 15.1,
      ntmEbitB: 145.0,
      revenueGrowthYoY: 7.5,
    },
  ];

  for (const p of peerList) {
    if (p.symbol === 'GOOG') continue;
    const quote = snapshot.peers[p.symbol];
    const price = quote.price;
    const marketCapB = price * p.dilutedSharesB;
    const evB = Math.max(1, marketCapB - p.netCashB);
    const forwardPe = p.ntmEps > 0 ? price / p.ntmEps : 0;
    const evToNtmEbit = p.ntmEbitB > 0 ? evB / p.ntmEbitB : 0;
    const peg = p.epsCagr3Y > 0 ? forwardPe / p.epsCagr3Y : 0;
    rows.push({
      symbol: p.symbol,
      name: p.name,
      price,
      changePercent: quote.changePercent,
      marketCapB,
      forwardPe,
      evToNtmEbit,
      epsCagr3Y: p.epsCagr3Y,
      peg,
      revenueGrowthYoY: p.revenueGrowthYoY,
      isTarget: false,
    });
  }

  return rows;
}
