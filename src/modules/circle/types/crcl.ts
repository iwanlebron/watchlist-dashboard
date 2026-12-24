export type DataSourceStatus = "live" | "fallback";

export interface OhlcvBar {
  date: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface IntradayPoint {
  time: string;
  price: number;
}

export interface StockQuote {
  symbol: string;
  name: string;
  exchange: string;
  price: number;
  prevClose: number;
  change: number;
  changePct: number;
  dayHigh: number;
  dayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  volume: number;
  marketState?: string;
  updatedAt: string;
}

export interface PeerQuote {
  symbol: string;
  name: string;
  category: "crypto_ally" | "rate_platform" | "payment_rail";
  categoryLabel: string;
  price: number;
  changePct: number;
  return3mPct: number;
  fiftyTwoWeekLow: number;
  fiftyTwoWeekHigh: number;
  week52PositionPct: number;
  forwardEvEbitdaRef: string;
  forwardEvNetRevRef: string;
  rationale: string;
}

export interface CrclCoinRatioPoint {
  date: string;
  crclNorm: number;
  coinNorm: number;
  ratio: number;
}

export interface MarketDataResponse {
  source: DataSourceStatus;
  fetchedAt: string;
  quote: StockQuote;
  history: OhlcvBar[];
  intraday: IntradayPoint[];
  peers: PeerQuote[];
  crclCoinRatio: CrclCoinRatioPoint[];
}

export interface StablecoinAsset {
  id: string;
  symbol: string;
  name: string;
  circulatingB: number;
  sharePct: number;
  change7dPct: number;
  change30dPct: number;
  chainCount: number;
}

export interface ChainBalance {
  chain: string;
  amountB: number;
  sharePct: number;
}

export interface UsdcHistoryPoint {
  date: string;
  circulatingB: number;
  netMintB: number;
}

export interface StablecoinDataResponse {
  source: DataSourceStatus;
  fetchedAt: string;
  totalMarketB: number;
  usdc: {
    currentB: number;
    qtdAvgB: number;
    sharePct: number;
    change7dB: number;
    change7dPct: number;
    change30dB: number;
    change30dPct: number;
    arcChainB: number;
    chains: ChainBalance[];
    history: UsdcHistoryPoint[];
  };
  eurcB: number;
  peers: StablecoinAsset[];
}

export interface RatePoint {
  date: string;
  sofr: number | null;
  effr: number | null;
  dgs3mo: number | null;
}

export interface RatesDataResponse {
  source: DataSourceStatus;
  fetchedAt: string;
  sofr: { latest: number; date: string; change30dBps: number };
  effr: { latest: number; date: string; change30dBps: number };
  dgs3mo: { latest: number; date: string; change30dBps: number };
  impliedRrrPct: number;
  history: RatePoint[];
}

export interface HistoricalQuarter {
  quarter: string;
  avgUsdcB: number;
  endUsdcB: number;
  rrrPct: number;
  reserveIncomeM: number;
  otherRevenueM: number;
  oneTimeArcM: number;
  recurringOtherM: number;
  distributionCostsM: number;
  rldcM: number;
  rldcMarginPct: number;
  coreRldcM: number;
  coreRldcMarginPct: number;
  adjOpexM: number;
  adjEbitdaM: number;
  recurringEbitdaM: number;
  meaningfulWalletsM: number;
  cpnTpvB: number;
  eurcM: number;
  usycB: number;
}

export type ScenarioPreset = "bear" | "base" | "bull" | "custom";

export interface ValuationInputs {
  usdcAvgB: number;
  rrrPct: number;
  coreRldcMarginPct: number;
  recurringNonInterestM: number; // Annualized $M
  annualOpexM: number; // Annualized Adjusted OpEx $M
  targetEvEbitda: number;
  targetEvRldc: number;
  sotpCoreMultiple: number;
  sotpGrowthMultiple: number;
  cpnTpvB: number;
  netCashB: number;
  arcAndCorpOptionB: number;
  dilutedSharesM: number;
}

export interface ValuationResult {
  annualReserveIncomeM: number;
  annualRecurringOtherM: number;
  annualTotalRecurringRevM: number;
  annualDistributionCostM: number;
  annualForwardRldcM: number;
  annualRecurringEbitdaM: number;
  modelA: {
    name: string;
    impliedEvB: number;
    perShare: number;
  };
  modelB: {
    name: string;
    coreEvB: number;
    growthEvB: number;
    cashAndOptionB: number;
    impliedEvB: number;
    perShare: number;
  };
  modelC: {
    name: string;
    impliedEvB: number;
    perShare: number;
  };
  modelD: {
    name: string;
    impliedEvB: number;
    impliedUsdcRequiredB: number;
    usdcGapPct: number;
    impliedCagr2yPct: number;
  };
  fairValue: number;
  bearFairValue: number;
  bullFairValue: number;
}

export interface NowcastResult {
  quarterLabel: string;
  daysElapsed: number;
  totalDays: number;
  qtdAvgUsdcB: number;
  fittedRrrPct: number;
  projectedReserveIncomeM: number;
  projectedRecurringOtherM: number;
  projectedCoreRldcM: number;
  projectedRecurringEbitdaM: number;
  annualizedReserveIncomeB: number;
  vsQ3ReserveDeltaPct: number;
  vsQ3UsdcDeltaPct: number;
}

export interface TechnicalIndicators {
  ma20: number | null;
  ma50: number | null;
  ma120: number | null;
  rsi14: number | null;
  bbUpper: number | null;
  bbMid: number | null;
  bbLower: number | null;
  atr14: number | null;
  support60d: number;
  resistance60d: number;
  week52PositionPct: number;
  ma20Series: (number | null)[];
  ma50Series: (number | null)[];
  rsiSeries: (number | null)[];
}

export type ValuationRating =
  | "deep_undervalued"
  | "undervalued"
  | "fair"
  | "overvalued"
  | "extreme_overvalued";

export type ZoneId = "strong_buy" | "buy" | "hold" | "trim" | "sell";

export interface PriceZone {
  id: ZoneId;
  label: string;
  shortLabel: string;
  actionHint: string;
  low: number;
  high: number | null;
  midpoint: number;
  distancePct: number;
  color: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
}

export interface TradingSignalResult {
  rating: ValuationRating;
  ratingLabel: string;
  ratingBadgeClass: string;
  deviationPct: number; // (currentPrice - fairValue) / fairValue * 100
  marginOfSafetyPct: number; // (fairValue - currentPrice) / fairValue * 100
  upsideToFairPct: number; // (fairValue - currentPrice) / currentPrice * 100
  currentZoneId: ZoneId;
  currentZoneLabel: string;
  zones: PriceZone[];
  invalidationPrice: number;
  invalidationReason: string;
  scores: {
    fundamental: number; // 0-100
    technical: number; // 0-100
    onchain: number; // 0-100
    composite: number; // 0-100
  };
  headlineVerdict: string;
  actionPlan: string;
}

export interface ArcTvlPoint {
  date: string;
  tvlM: number;
}

export interface ArcStableHistoryPoint {
  date: string;
  totalB: number;
  usdB: number;
  eurM: number;
  gbpM: number;
  netFlowM: number;
  nativePct: number;
}

export interface ArcStablecoinBreakdown {
  symbol: string;
  label: string;
  amountM: number;
  change7dPct: number;
  sharePct: number;
}

export interface ArcDexProtocol {
  name: string;
  volume24hM: number;
  volume7dM: number;
  volume30dM: number;
  share30dPct: number;
}

export interface ArcFeeProtocol {
  name: string;
  category: string;
  fees24hK: number;
  fees7dK: number;
  fees30dK: number;
  share30dPct: number;
}

export interface ArcCategoryBreakdown {
  category: string;
  fees30dK: number;
  sharePct: number;
  protocolCount: number;
}

export interface ArcRpcStatus {
  status: DataSourceStatus;
  chainId: number;
  blockNumber: number;
  avgBlockTimeSec: number;
  latestBlockTxCount: number;
  gasPriceGwei: number;
  transferGasUsd: number;
}

export interface ArcChainDataResponse {
  source: DataSourceStatus;
  fetchedAt: string;
  launchDate: string;
  tvl: {
    currentM: number;
    rank: number | null;
    totalChains: number;
    change7dPct: number;
    change30dPct: number;
    athM: number;
    athDate: string;
    history: ArcTvlPoint[];
  };
  stablecoins: {
    totalB: number;
    usdB: number;
    eurM: number;
    gbpM: number;
    nativeMintedPct: number;
    change7dM: number;
    change7dPct: number;
    change30dM: number;
    change30dPct: number;
    breakdown: ArcStablecoinBreakdown[];
    history: ArcStableHistoryPoint[];
  };
  dex: {
    volume24hM: number;
    volume7dM: number;
    volume30dM: number;
    volume1yM: number;
    change7dPct: number;
    protocolCount: number;
    topProtocols: ArcDexProtocol[];
    history: Array<{ date: string; volumeM: number }>;
  };
  fees: {
    fees24hK: number;
    fees7dK: number;
    fees30dK: number;
    fees1yM: number;
    annualizedFeesM: number;
    revenue24hK: number;
    revenue7dK: number;
    revenue30dK: number;
    protocolCount: number;
    topProtocols: ArcFeeProtocol[];
    categories: ArcCategoryBreakdown[];
    history: Array<{ date: string; feesK: number }>;
  };
  rpc: ArcRpcStatus;
}
