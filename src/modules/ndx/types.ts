export type SignalStatus = "green" | "amber" | "red";

export type ChartRange = "6M" | "1Y" | "3Y" | "5Y";

export interface SourceItemStatus {
  ok: boolean;
  note: string;
}

export interface SnapshotResponse {
  generatedAt: string;
  asOfDate: string | null;
  meta?: {
    fromCache: boolean;
    stale: boolean;
    refreshError: string | null;
  };
  sourceStatus: {
    fred: SourceItemStatus;
    nasdaq: SourceItemStatus;
    yahooQuotes: SourceItemStatus;
    yahooFundamentals: SourceItemStatus;
    yahooCharts: SourceItemStatus;
  };
  summary: {
    ndx: {
      price: number | null;
      changePct: number | null;
      ma200: number | null;
      aboveMa200Pct: number | null;
      high52w: number | null;
      drawdownFrom52wHighPct: number | null;
      ytdPct: number | null;
    };
    qqq: {
      price: number | null;
      changePct: number | null;
      high52w: number | null;
      drawdownFrom52wHighPct: number | null;
      ytdPct: number | null;
      officialTrailingPE: number | null;
      dividendYieldPct: number | null;
    };
    qqqe: {
      price: number | null;
      changePct: number | null;
      ytdPct: number | null;
      officialTrailingPE: number | null;
      equalForwardPE: number | null;
    };
    spy: {
      price: number | null;
      ytdPct: number | null;
      officialTrailingPE: number | null;
    };
    qqqSpyTrailingPeRatio: number | null;
    vxn: number | null;
    weightedForwardPE: number | null;
    weightedTrailingPE: number | null;
    medianForwardPE: number | null;
    coverageCount: number;
    constituentCount: number;
    coverageWeightPct: number | null;
    impliedEpsGrowthPct: number | null;
    indexPeg: number | null;
    earningsYieldPct: number | null;
    us10yYield: number | null;
    us10yDate: string | null;
    us10yDeltaBps: number | null;
    tips10yYield: number | null;
    tips10yDate: string | null;
    tips10yDeltaBps: number | null;
    breakeven10yPct: number | null;
    erpNominalPct: number | null;
    erpRealSpreadPct: number | null;
    top10WeightPct: number | null;
    topHoldingsAgg: {
      fcfYieldPct: number | null;
      capexToOcfPct: number | null;
      weightedRoePct: number | null;
      weightedMarginPct: number | null;
      totalFcf: number | null;
      totalCapex: number | null;
      totalOcf: number | null;
    };
  };
  signals: {
    overall: {
      headline: string;
      actionTag: string;
      actionAdvice: string;
    };
    dimensions: Array<{
      key: "valuation" | "growth" | "macro" | "structure";
      title: string;
      status: SignalStatus;
      badge: string;
      metricLabel: string;
      metricValue: string;
      summary: string;
    }>;
  };
  peDistribution: Array<{
    label: string;
    count: number;
    weightPct: number;
  }>;
  topHoldings: Array<{
    rank: number;
    symbol: string;
    name: string;
    weightPct: number | null;
    weightSource: "QQQ" | "MCAP";
    price: number | null;
    changePct: number | null;
    drawdown52wPct: number | null;
    marketCap: number | null;
    forwardPE: number | null;
    trailingPE: number | null;
    fcf: number | null;
    ocf: number | null;
    capex: number | null;
    fcfYieldPct: number | null;
    capexToOcfPct: number | null;
    roePct: number | null;
    profitMarginPct: number | null;
    revenueGrowthPct: number | null;
    evToEbitda: number | null;
  }>;
  charts: {
    priceAndMa: Array<{
      date: string;
      ndx: number | null;
      ma200: number | null;
      qqq: number | null;
      drawdownPct: number | null;
    }>;
    relativePerformance: Array<{
      date: string;
      qqq: number | null;
      qqqe: number | null;
      spy: number | null;
    }>;
    ratesAndVxn: Array<{
      date: string;
      us10y: number | null;
      tips10y: number | null;
      vxn: number | null;
    }>;
  };
}
