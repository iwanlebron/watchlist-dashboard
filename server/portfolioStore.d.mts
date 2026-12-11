export type HoldingCurrency = 'USD' | 'HKD' | 'CNY';

export interface PortfolioHolding {
  id: string;
  symbol: string;
  name: string;
  currency: HoldingCurrency;
  shares: number;
  avgCost: number;
}

export interface PortfolioCash {
  USD: number;
  CNY: number;
  HKD: number;
}

export interface PortfolioData {
  updatedAt: string;
  cash: PortfolioCash;
  holdings: PortfolioHolding[];
}

export const DEFAULT_PORTFOLIO: PortfolioData;
export function sanitizePortfolio(input: unknown): PortfolioData;
export function loadPortfolio(): Promise<{ portfolio: PortfolioData; storageDriver: string }>;
export function savePortfolio(data: unknown): Promise<{ portfolio: PortfolioData; storageDriver: string }>;
