export function getSnapshot(options?: { forceRefresh?: boolean }): Promise<{
  snapshot: Record<string, unknown>;
  fromCache: boolean;
  stale: boolean;
  refreshError?: string;
}>;
export function readCachedSnapshot(): Promise<Record<string, unknown> | null>;
