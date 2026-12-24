export interface TurnoverPoint {
  date: string;
  amount: number;
}

export interface StoredStockVolumeHistory {
  circle: TurnoverPoint[];
  google: TurnoverPoint[];
  tencent: TurnoverPoint[];
}

export interface StoredTurnoverHistory {
  updatedAt: string;
  cn: TurnoverPoint[];
  hk: TurnoverPoint[];
  us: TurnoverPoint[];
  crypto: TurnoverPoint[];
  stocks: StoredStockVolumeHistory;
}

export function getTurnoverStorageDriver(): 'upstash' | 'blob' | 'local';
export function sanitizeTurnoverHistory(input: unknown): StoredTurnoverHistory;
export function mergeTurnoverSeries(
  existing: TurnoverPoint[],
  incoming: TurnoverPoint[],
  maxDays?: number,
): TurnoverPoint[];
export function hasHistoryChanged(
  prev: StoredTurnoverHistory,
  next: StoredTurnoverHistory,
): boolean;
export function loadTurnoverHistory(): Promise<{
  history: StoredTurnoverHistory;
  storageDriver: 'upstash' | 'blob' | 'local';
  readOk: boolean;
}>;
export function saveTurnoverHistory(data: StoredTurnoverHistory): Promise<{
  history: StoredTurnoverHistory;
  storageDriver: 'upstash' | 'blob' | 'local';
}>;
