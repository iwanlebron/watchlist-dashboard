import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth } from '../server/auth.mjs';

async function fetchYahooSymbol(symbol: string, timeoutMs = 6000) {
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
    if (!res.ok) return { symbol, price: null, previousClose: null };
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number; chartPreviousClose?: number; currency?: string };
        }>;
      };
    };
    const meta = json?.chart?.result?.[0]?.meta;
    const price =
      typeof meta?.regularMarketPrice === 'number' && Number.isFinite(meta.regularMarketPrice)
        ? meta.regularMarketPrice
        : null;
    const previousClose =
      typeof meta?.chartPreviousClose === 'number' && Number.isFinite(meta.chartPreviousClose)
        ? meta.chartPreviousClose
        : null;
    return { symbol, price, previousClose, currency: meta?.currency };
  } catch {
    return { symbol, price: null, previousClose: null };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, max-age=20');
  try {
    const [tencent, cnyhkd, us10y, hstech] = await Promise.all([
      fetchYahooSymbol('0700.HK'),
      fetchYahooSymbol('CNYHKD=X'),
      fetchYahooSymbol('^TNX'),
      fetchYahooSymbol('^HSTECH'),
    ]);

    const hasLive =
      tencent.price !== null || cnyhkd.price !== null || us10y.price !== null || hstech.price !== null;

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        live: hasLive,
        updatedAt: new Date().toISOString(),
        quotes: {
          priceHkd: tencent.price,
          prevCloseHkd: tencent.previousClose ?? null,
          cnyToHkd: cnyhkd.price,
          us10yYieldPct: us10y.price,
          hstechLevel: hstech.price,
        },
        error: hasLive ? null : '上游行情接口暂不可达或超时，已保留本地基准快照',
      }),
    );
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
