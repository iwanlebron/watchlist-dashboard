import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth } from '../server/auth.mjs';

interface YahooQuoteResult {
  symbol: string;
  price: number | null;
  previousClose: number | null;
  changePct: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  currency?: string;
}

interface TencentQuotePayload {
  live: boolean;
  updatedAt: string;
  quotes: {
    priceHkd?: number | null;
    prevCloseHkd?: number | null;
    changePct?: number | null;
    week52HighHkd?: number | null;
    week52LowHkd?: number | null;
    cnyToHkd?: number | null;
    us10yYieldPct?: number | null;
    hstechLevel?: number | null;
  };
  error: string | null;
}

const CACHE_TTL_MS = 30_000;
let fullCache: { expiresAt: number; payload: TencentQuotePayload } | null = null;
let liteCache: { expiresAt: number; payload: TencentQuotePayload } | null = null;

async function fetchYahooSymbol(symbol: string, timeoutMs = 6000): Promise<YahooQuoteResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      return {
        symbol,
        price: null,
        previousClose: null,
        changePct: null,
        fiftyTwoWeekHigh: null,
        fiftyTwoWeekLow: null,
      };
    }
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            regularMarketChangePercent?: number;
            previousClose?: number;
            chartPreviousClose?: number;
            fiftyTwoWeekHigh?: number;
            fiftyTwoWeekLow?: number;
            currency?: string;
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

    // Prefer previous trading day's close from daily bars (not chartPreviousClose which is 5d ago)
    const previousClose =
      closes.length >= 2
        ? closes[closes.length - 2]
        : typeof meta?.previousClose === 'number' && Number.isFinite(meta.previousClose)
          ? meta.previousClose
          : typeof meta?.chartPreviousClose === 'number' && Number.isFinite(meta.chartPreviousClose)
            ? meta.chartPreviousClose
            : null;

    const changePct =
      typeof meta?.regularMarketChangePercent === 'number' &&
      Number.isFinite(meta.regularMarketChangePercent)
        ? Number(meta.regularMarketChangePercent.toFixed(2))
        : price !== null && previousClose !== null && previousClose > 0
          ? Number((((price - previousClose) / previousClose) * 100).toFixed(2))
          : null;

    const fiftyTwoWeekHigh =
      typeof meta?.fiftyTwoWeekHigh === 'number' && Number.isFinite(meta.fiftyTwoWeekHigh)
        ? meta.fiftyTwoWeekHigh
        : null;
    const fiftyTwoWeekLow =
      typeof meta?.fiftyTwoWeekLow === 'number' && Number.isFinite(meta.fiftyTwoWeekLow)
        ? meta.fiftyTwoWeekLow
        : null;

    return {
      symbol,
      price,
      previousClose,
      changePct,
      fiftyTwoWeekHigh,
      fiftyTwoWeekLow,
      currency: meta?.currency,
    };
  } catch {
    return {
      symbol,
      price: null,
      previousClose: null,
      changePct: null,
      fiftyTwoWeekHigh: null,
      fiftyTwoWeekLow: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const isLite = url.searchParams.get('lite') === '1';
  const force = url.searchParams.get('force') === '1';

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', force ? 'private, no-store' : 'private, max-age=20');

  const now = Date.now();
  if (!force) {
    if (isLite) {
      if (fullCache && fullCache.expiresAt > now) {
        res.statusCode = 200;
        res.end(JSON.stringify(fullCache.payload));
        return;
      }
      if (liteCache && liteCache.expiresAt > now) {
        res.statusCode = 200;
        res.end(JSON.stringify(liteCache.payload));
        return;
      }
    } else if (fullCache && fullCache.expiresAt > now) {
      res.statusCode = 200;
      res.end(JSON.stringify(fullCache.payload));
      return;
    }
  }

  try {
    if (isLite) {
      const tencent = await fetchYahooSymbol('0700.HK');
      const hasLive = tencent.price !== null;
      const payload: TencentQuotePayload = {
        live: hasLive,
        updatedAt: new Date().toISOString(),
        quotes: {
          priceHkd: tencent.price,
          prevCloseHkd: tencent.previousClose,
          changePct: tencent.changePct,
          week52HighHkd: tencent.fiftyTwoWeekHigh,
          week52LowHkd: tencent.fiftyTwoWeekLow,
        },
        error: hasLive ? null : '上游行情接口暂不可达或超时，已保留本地基准快照',
      };
      if (hasLive) {
        liteCache = { expiresAt: now + CACHE_TTL_MS, payload };
      }
      res.statusCode = 200;
      res.end(JSON.stringify(payload));
      return;
    }

    const [tencent, cnyhkd, us10y, hstech] = await Promise.all([
      fetchYahooSymbol('0700.HK'),
      fetchYahooSymbol('CNYHKD=X'),
      fetchYahooSymbol('^TNX'),
      fetchYahooSymbol('^HSTECH'),
    ]);

    const hasLive =
      tencent.price !== null || cnyhkd.price !== null || us10y.price !== null || hstech.price !== null;

    const payload: TencentQuotePayload = {
      live: hasLive,
      updatedAt: new Date().toISOString(),
      quotes: {
        priceHkd: tencent.price,
        prevCloseHkd: tencent.previousClose,
        changePct: tencent.changePct,
        week52HighHkd: tencent.fiftyTwoWeekHigh,
        week52LowHkd: tencent.fiftyTwoWeekLow,
        cnyToHkd: cnyhkd.price,
        us10yYieldPct: us10y.price,
        hstechLevel: hstech.price,
      },
      error: hasLive ? null : '上游行情接口暂不可达或超时，已保留本地基准快照',
    };

    if (hasLive) {
      fullCache = { expiresAt: now + CACHE_TTL_MS, payload };
    }

    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch (err) {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        live: false,
        updatedAt: new Date().toISOString(),
        quotes: {},
        error: err instanceof Error ? err.message : '行情抓取异常，已降级为本地基准快照',
      }),
    );
  }
}
