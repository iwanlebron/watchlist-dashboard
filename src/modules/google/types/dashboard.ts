export interface QuoteSnapshot {
  symbol: string;
  name?: string;
  price: number;
  previousClose: number;
  change: number;
  changePercent: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  volume: number;
  marketState?: string;
  currency?: string;
  regularMarketTime?: number;
  postMarketPrice?: number;
  preMarketPrice?: number;
}

export interface MarketSnapshotResponse {
  fetchedAt: string;
  sourceStatus: 'live' | 'cached' | 'fallback';
  warning?: string;
  googl: QuoteSnapshot;
  goog: QuoteSnapshot;
  sp500: QuoteSnapshot;
  treasury10Y: {
    yieldPct: number;
    previousYieldPct: number;
    changeBps: number;
    source: string;
  };
  peers: Record<'MSFT' | 'META' | 'AMZN' | 'AAPL', QuoteSnapshot>;
}

export type HistoryRange = '1d' | '3m' | '1y' | '5y';

export interface CandlePoint {
  timestamp: number;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketHistoryResponse {
  symbol: string;
  range: HistoryRange;
  fetchedAt: string;
  sourceStatus: 'live' | 'cached' | 'fallback';
  warning?: string;
  meta: {
    regularMarketPrice: number;
    previousClose: number;
    fiftyTwoWeekHigh: number;
    fiftyTwoWeekLow: number;
    currency: string;
  };
  candles: CandlePoint[];
}

export interface QuarterlyFinancial {
  quarter: string;
  rev: number; // $B
  search: number; // $B
  youtubeAds: number; // $B
  googleServices: number; // $B
  cloud: number; // $B
  cloudEbit: number; // $B
  otherBetsRev: number; // $B
  otherBetsEbit: number; // $B
  operatingIncome: number; // $B
  gaapNetIncome: number; // $B
  gaapEps: number; // $/share
  ocf: number; // $B
  capex: number; // $B
  sbc: number; // $B
  buybacks: number; // $B
  dilutedShares: number; // B shares
  note?: string;
}

export interface BalanceSheetAndConsensus {
  cashAndMarketableDebt: number; // $B (Cash + Marketable Debt Securities)
  marketableEquity: number; // $B (Public/Private marketable equity)
  totalDebt: number; // $B
  dilutedShares: number; // B shares
  annualDividendPerShare: number; // $/share
  buybackRemainingAuth: number; // $B
  fy2026CapexGuidance: string;
  cloudBacklog: number; // $B
  ntmEpsConsensus: number; // $/share
  expectedEpsCagr3Y: number; // %
  ntmServicesEbit: number; // $B
  ntmCloudRevenue: number; // $B
  ntmCorporateCost: number; // $B
  effectiveTaxRate: number; // decimal e.g. 0.17
  sp500ForwardPe: number;
  historical5YPeBands: {
    p15: number;
    p35: number;
    median: number;
    p75: number;
    p90: number;
  };
  historicalEvEbitMedian: number;
  historicalAnnualCoreEps: Record<string, number>;
}

export interface PeerBaseline {
  symbol: 'GOOG' | 'MSFT' | 'META' | 'AMZN' | 'AAPL';
  name: string;
  ntmEps: number;
  epsCagr3Y: number;
  netCashB: number; // cash - debt ($B)
  dilutedSharesB: number;
  ntmEbitB: number;
  revenueGrowthYoY: number;
}

export type CatalystStatus = 'fermenting' | 'digesting' | 'watching' | 'priced_in';

export interface CatalystItem {
  id: string;
  title: string;
  category: '监管/反垄断' | 'AI 与搜索' | 'AI CapEx' | 'Other Bets';
  status: CatalystStatus;
  impact: '利空压力' | '中性观察' | '潜在催化';
  summary: string;
  note: string;
  updatedAt: string;
}

export interface KeyEventCountdown {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
}

export interface SotpInputs {
  servicesEbitMultiple: number;
  cloudEvSalesMultiple: number;
  waymoValuationB: number;
  equityHaircutPct: number;
  corporateCostMultiple: number;
}

export interface ReverseDcfInputs {
  waccPct: number;
  terminalGrowthPct: number;
  baseOwnerEarningsB: number;
  linkWaccToTreasury: boolean;
}

export interface PortfolioPosition {
  shares: number;
  avgCost: number;
  plannedBudgetUsd: number;
}
