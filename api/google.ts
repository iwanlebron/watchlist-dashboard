import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth } from '../server/auth.mjs';
import type {
  CandlePoint,
  HistoryRange,
  MarketHistoryResponse,
  MarketSnapshotResponse,
  QuoteSnapshot,
} from '../src/modules/google/types/dashboard';

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

interface LiteSnapshotResponse {
  fetchedAt: string;
  sourceStatus: 'live' | 'cached' | 'fallback';
  goog: QuoteSnapshot;
}

const SNAPSHOT_TTL_MS = 12_000;
const LITE_SNAPSHOT_TTL_MS = 30_000;
const HISTORY_INTRADAY_TTL_MS = 20_000;
const HISTORY_LONG_TTL_MS = 10 * 60_000;

let snapshotCache: CacheEntry<MarketSnapshotResponse> | null = null;
let liteSnapshotCache: CacheEntry<LiteSnapshotResponse> | null = null;
const historyCache = new Map<string, CacheEntry<MarketHistoryResponse>>();

const FALLBACK_SNAPSHOT: MarketSnapshotResponse = {
  fetchedAt: new Date().toISOString(),
  sourceStatus: 'fallback',
  warning: '当前使用内置基线行情快照（上游接口暂不可用）',
  googl: {
    symbol: 'GOOGL',
    name: 'Alphabet Inc. (Class A)',
    price: 295.16,
    previousClose: 293.8,
    change: 1.36,
    changePercent: 0.46,
    fiftyTwoWeekHigh: 408.61,
    fiftyTwoWeekLow: 262.73,
    volume: 69049943,
    marketState: 'REGULAR',
    currency: 'USD',
  },
  goog: {
    symbol: 'GOOG',
    name: 'Alphabet Inc. (Class C)',
    price: 291.78,
    previousClose: 290.5,
    change: 1.28,
    changePercent: 0.44,
    fiftyTwoWeekHigh: 405.1,
    fiftyTwoWeekLow: 260.15,
    volume: 41200000,
    marketState: 'REGULAR',
    currency: 'USD',
  },
  sp500: {
    symbol: '^GSPC',
    name: 'S&P 500',
    price: 7344.73,
    previousClose: 7320.4,
    change: 24.33,
    changePercent: 0.33,
    fiftyTwoWeekHigh: 7450.0,
    fiftyTwoWeekLow: 5800.0,
    volume: 0,
    marketState: 'REGULAR',
    currency: 'USD',
  },
  treasury10Y: {
    yieldPct: 4.923,
    previousYieldPct: 4.94,
    changeBps: -1.7,
    source: 'Baseline Fallback',
  },
  peers: {
    MSFT: {
      symbol: 'MSFT',
      name: 'Microsoft',
      price: 492.5,
      previousClose: 489.0,
      change: 3.5,
      changePercent: 0.72,
      fiftyTwoWeekHigh: 530.0,
      fiftyTwoWeekLow: 390.0,
      volume: 21000000,
      currency: 'USD',
    },
    META: {
      symbol: 'META',
      name: 'Meta Platforms',
      price: 685.2,
      previousClose: 681.0,
      change: 4.2,
      changePercent: 0.62,
      fiftyTwoWeekHigh: 740.0,
      fiftyTwoWeekLow: 510.0,
      volume: 14500000,
      currency: 'USD',
    },
    AMZN: {
      symbol: 'AMZN',
      name: 'Amazon',
      price: 238.4,
      previousClose: 236.9,
      change: 1.5,
      changePercent: 0.63,
      fiftyTwoWeekHigh: 265.0,
      fiftyTwoWeekLow: 175.0,
      volume: 38000000,
      currency: 'USD',
    },
    AAPL: {
      symbol: 'AAPL',
      name: 'Apple',
      price: 254.8,
      previousClose: 253.9,
      change: 0.9,
      changePercent: 0.35,
      fiftyTwoWeekHigh: 278.0,
      fiftyTwoWeekLow: 205.0,
      volume: 42000000,
      currency: 'USD',
    },
  },
};

interface YahooChartMeta {
  symbol?: string;
  shortName?: string;
  longName?: string;
  currency?: string;
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  regularMarketVolume?: number;
  marketState?: string;
  regularMarketTime?: number;
  postMarketPrice?: number;
  preMarketPrice?: number;
}

interface YahooChartResult {
  meta: YahooChartMeta;
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      open?: Array<number | null>;
      high?: Array<number | null>;
      low?: Array<number | null>;
      close?: Array<number | null>;
      volume?: Array<number | null>;
    }>;
  };
}

async function fetchWithTimeout(url: string, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'application/json,text/plain,*/*',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchYahooChart(
  symbol: string,
  interval: string,
  range: string,
): Promise<YahooChartResult> {
  const encoded = encodeURIComponent(symbol);
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  let lastError: Error | null = null;

  for (const host of hosts) {
    try {
      const url = `https://${host}/v8/finance/chart/${encoded}?interval=${interval}&range=${range}`;
      const res = await fetchWithTimeout(url);
      if (!res.ok) {
        lastError = new Error(`Yahoo chart ${symbol} HTTP ${res.status}`);
        continue;
      }
      const json = (await res.json()) as {
        chart?: { result?: YahooChartResult[]; error?: { description?: string } };
      };
      const result = json.chart?.result?.[0];
      if (!result || !result.meta) {
        lastError = new Error(
          json.chart?.error?.description || `Missing chart result for ${symbol}`,
        );
        continue;
      }
      return result;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError ?? new Error(`Failed to fetch Yahoo chart for ${symbol}`);
}

function toQuoteSnapshot(result: YahooChartResult, fallback: QuoteSnapshot): QuoteSnapshot {
  const meta = result.meta;
  const closes = (result.indicators?.quote?.[0]?.close ?? []).filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v),
  );
  const price =
    typeof meta.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice)
      ? meta.regularMarketPrice
      : closes[closes.length - 1] ?? fallback.price;

  const prevFromCandles = closes.length >= 2 ? closes[closes.length - 2] : undefined;
  const prevClose =
    typeof meta.previousClose === 'number' && Number.isFinite(meta.previousClose)
      ? meta.previousClose
      : prevFromCandles ??
        (typeof meta.chartPreviousClose === 'number' && Number.isFinite(meta.chartPreviousClose)
          ? meta.chartPreviousClose
          : fallback.previousClose);

  const change = price - prevClose;
  const changePercent = prevClose !== 0 ? (change / prevClose) * 100 : 0;

  return {
    symbol: meta.symbol ?? fallback.symbol,
    name: meta.shortName ?? meta.longName ?? fallback.name,
    price,
    previousClose: prevClose,
    change,
    changePercent,
    fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh ?? fallback.fiftyTwoWeekHigh,
    fiftyTwoWeekLow: meta.fiftyTwoWeekLow ?? fallback.fiftyTwoWeekLow,
    volume: meta.regularMarketVolume ?? fallback.volume,
    marketState: meta.marketState ?? fallback.marketState,
    currency: meta.currency ?? fallback.currency ?? 'USD',
    regularMarketTime: meta.regularMarketTime,
    postMarketPrice: meta.postMarketPrice,
    preMarketPrice: meta.preMarketPrice,
  };
}

async function fetchFredDgs10(): Promise<{ yieldPct: number; previousYieldPct: number }> {
  const res = await fetchWithTimeout('https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10');
  if (!res.ok) {
    throw new Error(`FRED HTTP ${res.status}`);
  }
  const text = await res.text();
  const lines = text.trim().split('\n').slice(1);
  const valid: number[] = [];
  for (let i = Math.max(0, lines.length - 15); i < lines.length; i += 1) {
    const [, rawVal] = lines[i].split(',');
    const val = Number.parseFloat(rawVal);
    if (Number.isFinite(val)) {
      valid.push(val);
    }
  }
  if (valid.length === 0) {
    throw new Error('No valid FRED DGS10 observations');
  }
  const yieldPct = valid[valid.length - 1];
  const previousYieldPct = valid.length >= 2 ? valid[valid.length - 2] : yieldPct;
  return { yieldPct, previousYieldPct };
}

async function buildLiteSnapshot(): Promise<LiteSnapshotResponse> {
  try {
    const chart = await fetchYahooChart('GOOG', '1d', '5d');
    const goog = toQuoteSnapshot(chart, FALLBACK_SNAPSHOT.goog);
    return {
      fetchedAt: new Date().toISOString(),
      sourceStatus: 'live',
      goog,
    };
  } catch {
    if (liteSnapshotCache) {
      return { ...liteSnapshotCache.data, sourceStatus: 'cached' };
    }
    return {
      fetchedAt: new Date().toISOString(),
      sourceStatus: 'fallback',
      goog: FALLBACK_SNAPSHOT.goog,
    };
  }
}

async function buildLiveSnapshot(): Promise<MarketSnapshotResponse> {
  const symbols = ['GOOGL', 'GOOG', '^GSPC', '^TNX', 'MSFT', 'META', 'AMZN', 'AAPL'] as const;
  const settled = await Promise.allSettled(
    symbols.map((sym) => fetchYahooChart(sym, '1d', '5d')),
  );

  const bySymbol = new Map<string, YahooChartResult>();
  const failed: string[] = [];
  symbols.forEach((sym, idx) => {
    const item = settled[idx];
    if (item.status === 'fulfilled') {
      bySymbol.set(sym, item.value);
    } else {
      failed.push(sym);
    }
  });

  if (!bySymbol.has('GOOGL') && snapshotCache) {
    return {
      ...snapshotCache.data,
      sourceStatus: 'cached',
      warning: 'Yahoo Finance 主接口短暂超时，展示最近一次实时缓存快照',
    };
  }

  if (bySymbol.size === 0) {
    return {
      ...FALLBACK_SNAPSHOT,
      fetchedAt: new Date().toISOString(),
    };
  }

  const googl = bySymbol.has('GOOGL')
    ? toQuoteSnapshot(bySymbol.get('GOOGL')!, FALLBACK_SNAPSHOT.googl)
    : FALLBACK_SNAPSHOT.googl;
  const goog = bySymbol.has('GOOG')
    ? toQuoteSnapshot(bySymbol.get('GOOG')!, FALLBACK_SNAPSHOT.goog)
    : FALLBACK_SNAPSHOT.goog;
  const sp500 = bySymbol.has('^GSPC')
    ? toQuoteSnapshot(bySymbol.get('^GSPC')!, FALLBACK_SNAPSHOT.sp500)
    : FALLBACK_SNAPSHOT.sp500;

  let treasury10Y = FALLBACK_SNAPSHOT.treasury10Y;
  if (bySymbol.has('^TNX')) {
    const tnxQuote = toQuoteSnapshot(bySymbol.get('^TNX')!, {
      symbol: '^TNX',
      price: FALLBACK_SNAPSHOT.treasury10Y.yieldPct,
      previousClose: FALLBACK_SNAPSHOT.treasury10Y.previousYieldPct,
      change: 0,
      changePercent: 0,
      fiftyTwoWeekHigh: 5.5,
      fiftyTwoWeekLow: 3.5,
      volume: 0,
    });
    treasury10Y = {
      yieldPct: tnxQuote.price,
      previousYieldPct: tnxQuote.previousClose,
      changeBps: (tnxQuote.price - tnxQuote.previousClose) * 100,
      source: 'Yahoo ^TNX',
    };
  } else {
    try {
      const fred = await fetchFredDgs10();
      treasury10Y = {
        yieldPct: fred.yieldPct,
        previousYieldPct: fred.previousYieldPct,
        changeBps: (fred.yieldPct - fred.previousYieldPct) * 100,
        source: 'FRED DGS10',
      };
    } catch {
      // keep fallback treasury10Y
    }
  }

  const peers = {
    MSFT: bySymbol.has('MSFT')
      ? toQuoteSnapshot(bySymbol.get('MSFT')!, FALLBACK_SNAPSHOT.peers.MSFT)
      : FALLBACK_SNAPSHOT.peers.MSFT,
    META: bySymbol.has('META')
      ? toQuoteSnapshot(bySymbol.get('META')!, FALLBACK_SNAPSHOT.peers.META)
      : FALLBACK_SNAPSHOT.peers.META,
    AMZN: bySymbol.has('AMZN')
      ? toQuoteSnapshot(bySymbol.get('AMZN')!, FALLBACK_SNAPSHOT.peers.AMZN)
      : FALLBACK_SNAPSHOT.peers.AMZN,
    AAPL: bySymbol.has('AAPL')
      ? toQuoteSnapshot(bySymbol.get('AAPL')!, FALLBACK_SNAPSHOT.peers.AAPL)
      : FALLBACK_SNAPSHOT.peers.AAPL,
  };

  return {
    fetchedAt: new Date().toISOString(),
    sourceStatus: failed.length === symbols.length ? 'fallback' : 'live',
    warning: failed.length > 0 ? `部分标的暂用缓存/基线: ${failed.join(', ')}` : undefined,
    googl,
    goog,
    sp500,
    treasury10Y,
    peers,
  };
}

function generateSyntheticCandles(range: HistoryRange): CandlePoint[] {
  const count = range === '1d' ? 78 : range === '3m' ? 63 : range === '1y' ? 252 : 1250;
  const nowSec = Math.floor(Date.now() / 1000);
  const stepSec = range === '1d' ? 300 : 86400;
  const endPrice = FALLBACK_SNAPSHOT.googl.price;
  const startPrice = range === '5y' ? 140 : range === '1y' ? 245 : range === '3m' ? 280 : 293.8;
  const candles: CandlePoint[] = [];

  for (let i = 0; i < count; i += 1) {
    const t = i / Math.max(1, count - 1);
    const wave = Math.sin(i * 0.14) * 0.04 + Math.cos(i * 0.05) * 0.03;
    const base = startPrice + (endPrice - startPrice) * t;
    const close = Number((base * (1 + wave * (1 - t * 0.6))).toFixed(2));
    const ts = nowSec - (count - 1 - i) * stepSec;
    const d = new Date(ts * 1000);
    const date =
      range === '1d'
        ? d.toISOString().slice(11, 16)
        : d.toISOString().slice(0, 10);
    candles.push({
      timestamp: ts,
      date,
      open: Number((close * 0.996).toFixed(2)),
      high: Number((close * 1.008).toFixed(2)),
      low: Number((close * 0.991).toFixed(2)),
      close,
      volume: 35_000_000,
    });
  }
  return candles;
}

function parseYahooCandles(result: YahooChartResult, range: HistoryRange): CandlePoint[] {
  const timestamps = result.timestamp ?? [];
  const quote = result.indicators?.quote?.[0];
  if (!quote || timestamps.length === 0) return [];

  const opens = quote.open ?? [];
  const highs = quote.high ?? [];
  const lows = quote.low ?? [];
  const closes = quote.close ?? [];
  const volumes = quote.volume ?? [];

  const candles: CandlePoint[] = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const close = closes[i];
    const ts = timestamps[i];
    if (typeof close !== 'number' || !Number.isFinite(close) || typeof ts !== 'number') {
      continue;
    }
    const d = new Date(ts * 1000);
    const date =
      range === '1d'
        ? d.toLocaleTimeString('en-US', {
            timeZone: 'America/New_York',
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
          })
        : d.toISOString().slice(0, 10);

    const open = typeof opens[i] === 'number' && Number.isFinite(opens[i]) ? (opens[i] as number) : close;
    const high = typeof highs[i] === 'number' && Number.isFinite(highs[i]) ? (highs[i] as number) : close;
    const low = typeof lows[i] === 'number' && Number.isFinite(lows[i]) ? (lows[i] as number) : close;
    const volume =
      typeof volumes[i] === 'number' && Number.isFinite(volumes[i]) ? (volumes[i] as number) : 0;

    candles.push({
      timestamp: ts,
      date,
      open,
      high,
      low,
      close,
      volume,
    });
  }
  return candles;
}

async function buildHistoryResponse(range: HistoryRange): Promise<MarketHistoryResponse> {
  const paramMap: Record<HistoryRange, { interval: string; yahooRange: string }> = {
    '1d': { interval: '5m', yahooRange: '1d' },
    '3m': { interval: '1d', yahooRange: '3mo' },
    '1y': { interval: '1d', yahooRange: '1y' },
    '5y': { interval: '1d', yahooRange: '5y' },
  };
  const { interval, yahooRange } = paramMap[range];

  try {
    const result = await fetchYahooChart('GOOG', interval, yahooRange);
    const candles = parseYahooCandles(result, range);
    if (candles.length === 0) {
      throw new Error('Parsed 0 candles');
    }
    const meta = result.meta;
    return {
      symbol: meta.symbol ?? 'GOOG',
      range,
      fetchedAt: new Date().toISOString(),
      sourceStatus: 'live',
      meta: {
        regularMarketPrice: meta.regularMarketPrice ?? candles[candles.length - 1].close,
        previousClose: meta.chartPreviousClose ?? meta.previousClose ?? candles[0].close,
        fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh ?? FALLBACK_SNAPSHOT.goog.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: meta.fiftyTwoWeekLow ?? FALLBACK_SNAPSHOT.goog.fiftyTwoWeekLow,
        currency: meta.currency ?? 'USD',
      },
      candles,
    };
  } catch {
    const existing = historyCache.get(range);
    if (existing) {
      return {
        ...existing.data,
        sourceStatus: 'cached',
        warning: '历史行情接口短暂不可用，使用缓存数据',
      };
    }
    const synthetic = generateSyntheticCandles(range);
    return {
      symbol: 'GOOG',
      range,
      fetchedAt: new Date().toISOString(),
      sourceStatus: 'fallback',
      warning: '上游历史行情暂时不可用，当前显示合成走势基线',
      meta: {
        regularMarketPrice: FALLBACK_SNAPSHOT.goog.price,
        previousClose: FALLBACK_SNAPSHOT.goog.previousClose,
        fiftyTwoWeekHigh: FALLBACK_SNAPSHOT.goog.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: FALLBACK_SNAPSHOT.goog.fiftyTwoWeekLow,
        currency: 'USD',
      },
      candles: synthetic,
    };
  }
}

export function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(payload));
}

export async function handleMarketApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<boolean> {
  if (!req.url || !req.url.startsWith('/api/market/')) {
    return false;
  }

  const url = new URL(req.url, 'http://127.0.0.1');
  const force = url.searchParams.get('force') === '1';

  if (url.pathname === '/api/market/snapshot') {
    const now = Date.now();
    const isLite = url.searchParams.get('lite') === '1';
    if (isLite) {
      if (!force && snapshotCache && snapshotCache.expiresAt > now) {
        sendJson(res, 200, {
          fetchedAt: snapshotCache.data.fetchedAt,
          sourceStatus: 'cached',
          goog: snapshotCache.data.goog,
        });
        return true;
      }
      if (!force && liteSnapshotCache && liteSnapshotCache.expiresAt > now) {
        sendJson(res, 200, { ...liteSnapshotCache.data, sourceStatus: 'cached' });
        return true;
      }
      const data = await buildLiteSnapshot();
      if (data.sourceStatus === 'live') {
        liteSnapshotCache = { data, expiresAt: now + LITE_SNAPSHOT_TTL_MS };
      }
      sendJson(res, 200, data);
      return true;
    }

    if (!force && snapshotCache && snapshotCache.expiresAt > now) {
      sendJson(res, 200, { ...snapshotCache.data, sourceStatus: 'cached' });
      return true;
    }
    const data = await buildLiveSnapshot();
    if (data.sourceStatus === 'live') {
      snapshotCache = { data, expiresAt: now + SNAPSHOT_TTL_MS };
    }
    sendJson(res, 200, data);
    return true;
  }

  if (url.pathname === '/api/market/history') {
    const rawRange = url.searchParams.get('range') ?? '5y';
    const range: HistoryRange =
      rawRange === '1d' || rawRange === '3m' || rawRange === '1y' || rawRange === '5y'
        ? rawRange
        : '5y';
    const now = Date.now();
    const cached = historyCache.get(range);
    if (!force && cached && cached.expiresAt > now) {
      sendJson(res, 200, { ...cached.data, sourceStatus: 'cached' });
      return true;
    }
    const data = await buildHistoryResponse(range);
    if (data.sourceStatus === 'live') {
      const ttl = range === '1d' ? HISTORY_INTRADAY_TTL_MS : HISTORY_LONG_TTL_MS;
      historyCache.set(range, { data, expiresAt: now + ttl });
    }
    sendJson(res, 200, data);
    return true;
  }

  sendJson(res, 404, { error: 'Unknown market endpoint' });
  return true;
}


export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const endpoint =
    url.searchParams.get("endpoint") ||
    url.pathname.replace(/^\/api\/google\/?/, "").split("/")[0] ||
    "snapshot";
  const params = new URLSearchParams(url.searchParams);
  params.delete("endpoint");
  const qs = params.toString();
  const originalUrl = req.url;
  req.url = "/api/market/" + endpoint + (qs ? "?" + qs : "");
  try {
    await handleMarketApiRequest(req, res);
  } finally {
    req.url = originalUrl;
  }
}
