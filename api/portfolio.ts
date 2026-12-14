import type { IncomingMessage, ServerResponse } from 'node:http';
import { readJsonBody, requireAuth } from '../server/auth.mjs';
import { loadPortfolio, savePortfolio } from '../server/portfolioStore.mjs';

interface QuoteEntry {
  symbol: string;
  price: number | null;
  prevClose: number | null;
  change: number | null;
  changePct: number | null;
  currency: string | null;
  live: boolean;
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(payload));
}

const QUOTE_CACHE_TTL_MS = 45_000;
const quoteCache = new Map<string, { expiresAt: number; entry: QuoteEntry }>();

async function fetchYahooQuote(symbol: string, force = false): Promise<QuoteEntry> {
  const now = Date.now();
  if (!force) {
    const cached = quoteCache.get(symbol);
    if (cached && cached.expiresAt > now) {
      return cached.entry;
    }
  }
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol,
    )}?interval=1d&range=5d`;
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

    if (price === null) {
      return { symbol, price: null, prevClose: null, change: null, changePct: null, currency: meta?.currency ?? null, live: false };
    }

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

    const entry: QuoteEntry = {
      symbol,
      price: Number(price.toFixed(4)),
      prevClose: Number(prevClose.toFixed(4)),
      change: Number(change.toFixed(4)),
      changePct: Number(changePct.toFixed(2)),
      currency: meta?.currency ?? null,
      live: true,
    };
    quoteCache.set(symbol, { expiresAt: Date.now() + QUOTE_CACHE_TTL_MS, entry });
    return entry;
  } catch {
    return { symbol, price: null, prevClose: null, change: null, changePct: null, currency: null, live: false };
  }
}

async function fetchQuotesAndFx(symbols: string[], force = false) {
  const uniqueSymbols = Array.from(new Set(symbols.filter(Boolean)));
  const [cnyQuote, hkdQuote, ...stockQuotes] = await Promise.all([
    fetchYahooQuote('CNY=X', force),
    fetchYahooQuote('HKD=X', force),
    ...uniqueSymbols.map((s) => fetchYahooQuote(s, force)),
  ]);

  const quotes: Record<string, QuoteEntry> = {};
  for (const q of stockQuotes) {
    quotes[q.symbol] = q;
  }

  return {
    quotes,
    fx: {
      usdToCny: cnyQuote.price && cnyQuote.price > 3 && cnyQuote.price < 15 ? Number(cnyQuote.price.toFixed(4)) : 7.25,
      usdToHkd: hkdQuote.price && hkdQuote.price > 5 && hkdQuote.price < 10 ? Number(hkdQuote.price.toFixed(4)) : 7.78,
      fetchedAt: new Date().toISOString(),
    },
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;

  const method = (req.method || 'GET').toUpperCase();
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const force = url.searchParams.get('force') === '1';

  try {
    if (method === 'GET') {
      const { portfolio, storageDriver } = await loadPortfolio();
      const { quotes, fx } = await fetchQuotesAndFx(
        portfolio.holdings.map((h) => h.symbol),
        force,
      );
      return sendJson(res, 200, { portfolio, quotes, fx, storageDriver });
    }

    if (method === 'PUT' || method === 'POST') {
      const body = await readJsonBody(req);
      const { portfolio, storageDriver } = await savePortfolio(body);
      const { quotes, fx } = await fetchQuotesAndFx(portfolio.holdings.map((h) => h.symbol));
      return sendJson(res, 200, { portfolio, quotes, fx, storageDriver });
    }

    return sendJson(res, 405, { error: 'Method Not Allowed' });
  } catch (err) {
    return sendJson(res, 500, {
      error: '持仓数据读写失败',
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}
