import type { TurnoverPoint } from './turnoverStore.mjs';

export interface MarketTurnoverItem {
  id: 'cn' | 'hk' | 'us' | 'crypto';
  code: 'CN' | 'HK' | 'US' | 'CR';
  name: string;
  subtitle: string;
  unit: '万亿人民币' | '亿港元' | '亿美元';
  metricLabel: '日成交额' | '24H 成交额';
  latest: TurnoverPoint | null;
  previous: TurnoverPoint | null;
  changePct: number | null;
  changeBasis: 'prev_record' | 'rolling_24h' | 'none';
  avg5: number | null;
  avg20: number | null;
  vsAvg5Pct: number | null;
  vsAvg20Pct: number | null;
  volumeRatio20: number | null;
  history: TurnoverPoint[];
  recordedDays: number;
  statusLabel: string;
  statusTone: 'emerald' | 'amber' | 'sky';
  methodology: string;
  source: string;
  live: boolean;
}

export interface StockVolumeItem {
  id: 'circle' | 'google' | 'tencent';
  symbol: string;
  name: string;
  unit: '万股';
  latest: TurnoverPoint | null;
  previous: TurnoverPoint | null;
  changePct: number | null;
  avg5: number | null;
  avg20: number | null;
  vsAvg5Pct: number | null;
  vsAvg20Pct: number | null;
  volumeRatio5: number | null;
  volumeRatio20: number | null;
  ytdAvg: number | null;
  ytdDays: number;
  history: TurnoverPoint[];
  recordedDays: number;
  source: string;
  live: boolean;
}

export interface TurnoverApiResponse {
  fetchedAt: string;
  storageDriver: 'upstash' | 'blob' | 'local';
  autoSyncSchedule: string;
  markets: {
    cn: MarketTurnoverItem;
    hk: MarketTurnoverItem;
    us: MarketTurnoverItem;
    crypto: MarketTurnoverItem;
  };
  stocks: {
    circle: StockVolumeItem;
    google: StockVolumeItem;
    tencent: StockVolumeItem;
  };
}

export const AUTO_SYNC_SCHEDULE_LABEL: string;
export function buildTurnoverPayload(): Promise<TurnoverApiResponse>;
