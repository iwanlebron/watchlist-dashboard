import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth } from '../server/auth.mjs';

export interface FearGreedItem {
  value: number | null;
  rating: string;
  labelZh: string;
  prevDay: number | null;
  prevWeek: number | null;
  prevMonth?: number | null;
  updatedAt: string | null;
  source: string;
  live: boolean;
}

export interface MacroAnchorItem {
  id: 'us10y' | 'vix' | 'dxy' | 'btc' | 'spx' | 'ndx' | 'hyg' | 'irx' | 'hsi';
  symbol: string;
  label: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
  ma200?: number | null;
  vsMa200Pct?: number | null;
  drawdown52wPct?: number | null;
  spread10y3m?: number | null;
  live: boolean;
}

export interface SentimentResponse {
  fetchedAt: string;
  usStock: FearGreedItem;
  crypto: FearGreedItem;
  macro: {
    us10y: MacroAnchorItem;
    vix: MacroAnchorItem;
    dxy: MacroAnchorItem;
    btc: MacroAnchorItem;
    spx: MacroAnchorItem;
    ndx: MacroAnchorItem;
    hyg: MacroAnchorItem;
    irx: MacroAnchorItem;
    hsi: MacroAnchorItem;
  };
}

const CACHE_TTL_MS = 3 * 60_000;
let cached: { expiresAt: number; payload: SentimentResponse } | null = null;

function classifyZh(score: number | null, fallbackRating?: string): string {
  if (score === null || !Number.isFinite(score)) {
    return fallbackRating || '暂无数据';
  }
  if (score < 25) return '极度恐慌';
  if (score < 45) return '恐慌';
  if (score <= 55) return '中性';
  if (score <= 75) return '贪婪';
  return '极度贪婪';
}

async function fetchUsStockFearGreed(): Promise<FearGreedItem> {
  try {
    const res = await fetch('https://production.dataviz.cnn.io/index/fearandgreed/graphdata', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
        Referer: 'https://edition.cnn.com/markets/fear-and-greed',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`CNN HTTP ${res.status}`);
    const json = (await res.json()) as {
      fear_and_greed?: {
        score?: number;
        rating?: string;
        timestamp?: string;
        previous_close?: number;
        previous_1_week?: number;
        previous_1_month?: number;
      };
    };
    const fg = json?.fear_and_greed;
    if (!fg || typeof fg.score !== 'number') throw new Error('CNN empty payload');

    const value = Math.round(fg.score);
    return {
      value,
      rating: fg.rating ?? '',
      labelZh: classifyZh(value, fg.rating),
      prevDay: typeof fg.previous_close === 'number' ? Math.round(fg.previous_close) : null,
      prevWeek: typeof fg.previous_1_week === 'number' ? Math.round(fg.previous_1_week) : null,
      prevMonth: typeof fg.previous_1_month === 'number' ? Math.round(fg.previous_1_month) : null,
      updatedAt: fg.timestamp ?? new Date().toISOString(),
      source: 'CNN Business',
      live: true,
    };
  } catch {
    return {
      value: null,
      rating: 'unavailable',
      labelZh: '暂不可用',
      prevDay: null,
      prevWeek: null,
      prevMonth: null,
      updatedAt: null,
      source: 'CNN Business',
      live: false,
    };
  }
}

async function fetchCryptoFearGreed(): Promise<FearGreedItem> {
  try {
    const res = await fetch('https://api.alternative.me/fng/?limit=8', {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Alternative.me HTTP ${res.status}`);
    const json = (await res.json()) as {
      data?: Array<{
        value?: string;
        value_classification?: string;
        timestamp?: string;
      }>;
    };
    const rows = json?.data ?? [];
    if (rows.length === 0) throw new Error('Empty crypto fng data');

    const latest = rows[0];
    const value = Number(latest.value);
    const prevDay = rows[1]?.value !== undefined ? Number(rows[1].value) : null;
    const prevWeek =
      rows[7]?.value !== undefined
        ? Number(rows[7].value)
        : rows[rows.length - 1]?.value !== undefined
          ? Number(rows[rows.length - 1].value)
          : null;
    const tsSec = Number(latest.timestamp);

    return {
      value: Number.isFinite(value) ? Math.round(value) : null,
      rating: latest.value_classification ?? '',
      labelZh: classifyZh(Number.isFinite(value) ? value : null, latest.value_classification),
      prevDay: prevDay !== null && Number.isFinite(prevDay) ? Math.round(prevDay) : null,
      prevWeek: prevWeek !== null && Number.isFinite(prevWeek) ? Math.round(prevWeek) : null,
      updatedAt:
        Number.isFinite(tsSec) && tsSec > 0
          ? new Date(tsSec * 1000).toISOString()
          : new Date().toISOString(),
      source: 'Alternative.me',
      live: true,
    };
  } catch {
    return {
      value: null,
      rating: 'unavailable',
      labelZh: '暂不可用',
      prevDay: null,
      prevWeek: null,
      updatedAt: null,
      source: 'Alternative.me',
      live: false,
    };
  }
}

async function fetchYahooAnchor(
  id: MacroAnchorItem['id'],
  symbol: string,
  label: string,
  withCycle = false,
): Promise<MacroAnchorItem> {
  try {
    const range = withCycle ? '1y' : '5d';
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol,
    )}?interval=1d&range=${range}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`Yahoo ${symbol} HTTP ${res.status}`);
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            regularMarketChangePercent?: number;
            previousClose?: number;
            chartPreviousClose?: number;
            fiftyTwoWeekHigh?: number;
          };
          indicators?: {
            quote?: Array<{ close?: Array<number | null> }>;
          };
        }>;
      };
    };
    const result = json?.chart?.result?.[0];
    const meta = result?.meta;
    const closes = (result?.indicators?.quote?.[0]?.close ?? []).filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v),
    );

    const price =
      typeof meta?.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice)
        ? meta.regularMarketPrice
        : closes.length > 0
          ? closes[closes.length - 1]
          : null;

    if (price === null) throw new Error(`Missing price for ${symbol}`);

    // Prefer previous trading day's close from daily bars for accurate 1D change
    const prevClose =
      closes.length >= 2
        ? closes[closes.length - 2]
        : typeof meta?.previousClose === 'number' && Number.isFinite(meta.previousClose)
          ? meta.previousClose
          : typeof meta?.chartPreviousClose === 'number' && Number.isFinite(meta.chartPreviousClose)
            ? meta.chartPreviousClose
            : price;

    const change = price - prevClose;
    const changePct =
      typeof meta?.regularMarketChangePercent === 'number' &&
      Number.isFinite(meta.regularMarketChangePercent)
        ? meta.regularMarketChangePercent
        : prevClose > 0
          ? (change / prevClose) * 100
          : 0;

    let ma200: number | null | undefined;
    let vsMa200Pct: number | null | undefined;
    let drawdown52wPct: number | null | undefined;

    if (withCycle && closes.length > 0) {
      const maSlice = closes.slice(-200);
      if (maSlice.length >= 120) {
        const avg = maSlice.reduce((a, b) => a + b, 0) / maSlice.length;
        ma200 = Number(avg.toFixed(2));
        vsMa200Pct = Number((((price - avg) / avg) * 100).toFixed(2));
      } else {
        ma200 = null;
        vsMa200Pct = null;
      }
      const high52w =
        typeof meta?.fiftyTwoWeekHigh === 'number' && Number.isFinite(meta.fiftyTwoWeekHigh)
          ? meta.fiftyTwoWeekHigh
          : Math.max(...closes);
      drawdown52wPct = high52w > 0 ? Number((((price - high52w) / high52w) * 100).toFixed(2)) : null;
    }

    const decimals = id === 'us10y' || id === 'irx' ? 3 : 2;

    return {
      id,
      symbol,
      label,
      price: Number(price.toFixed(decimals)),
      change: Number(change.toFixed(decimals)),
      changePct: Number(changePct.toFixed(2)),
      ...(withCycle ? { ma200, vsMa200Pct, drawdown52wPct } : {}),
      live: true,
    };
  } catch {
    return {
      id,
      symbol,
      label,
      price: null,
      change: null,
      changePct: null,
      ...(withCycle ? { ma200: null, vsMa200Pct: null, drawdown52wPct: null } : {}),
      live: false,
    };
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const force = url.searchParams.get('force') === '1';

  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (!force && cached && cached.expiresAt > Date.now()) {
    res.setHeader('Cache-Control', 'private, max-age=20');
    res.statusCode = 200;
    res.end(JSON.stringify(cached.payload));
    return;
  }

  const [usStock, crypto, us10y, vix, dxy, btc, spx, ndx, hyg, irx, hsi] = await Promise.all([
    fetchUsStockFearGreed(),
    fetchCryptoFearGreed(),
    fetchYahooAnchor('us10y', '^TNX', '10Y 美债'),
    fetchYahooAnchor('vix', '^VIX', 'VIX 恐慌'),
    fetchYahooAnchor('dxy', 'DX-Y.NYB', '美元指数'),
    fetchYahooAnchor('btc', 'BTC-USD', 'BTC'),
    fetchYahooAnchor('spx', '^GSPC', '标普 500', true),
    fetchYahooAnchor('ndx', '^NDX', '纳指 100', true),
    fetchYahooAnchor('hyg', 'HYG', '高收益债 HYG', true),
    fetchYahooAnchor('irx', '^IRX', '3M 短债'),
    fetchYahooAnchor('hsi', '^HSI', '恒生指数', true),
  ]);

  const irxWithSpread: MacroAnchorItem = {
    ...irx,
    spread10y3m:
      us10y.price !== null && irx.price !== null
        ? Number((us10y.price - irx.price).toFixed(2))
        : null,
  };

  const payload: SentimentResponse = {
    fetchedAt: new Date().toISOString(),
    usStock,
    crypto,
    macro: { us10y, vix, dxy, btc, spx, ndx, hyg, irx: irxWithSpread, hsi },
  };

  if (usStock.live || crypto.live || us10y.live || btc.live) {
    cached = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
  }

  res.setHeader('Cache-Control', force ? 'private, no-store' : 'private, max-age=20');
  res.statusCode = 200;
  res.end(JSON.stringify(payload));
}
