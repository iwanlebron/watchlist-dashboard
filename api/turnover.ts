import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth } from '../server/auth.mjs';
import {
  buildTurnoverPayload,
  type MarketTurnoverItem,
  type StockVolumeItem,
  type TurnoverApiResponse,
} from '../server/turnoverService.mjs';

export type { MarketTurnoverItem, StockVolumeItem, TurnoverApiResponse };
export { buildTurnoverPayload };

const CACHE_TTL_MS = 5 * 60_000;
let cached: { expiresAt: number; payload: TurnoverApiResponse } | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const force = url.searchParams.get('force') === '1';

  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (!force && cached && cached.expiresAt > Date.now()) {
    res.setHeader('Cache-Control', 'private, max-age=30');
    res.statusCode = 200;
    res.end(JSON.stringify(cached.payload));
    return;
  }

  const payload = await buildTurnoverPayload();

  if (
    payload.markets.cn.live ||
    payload.markets.hk.live ||
    payload.markets.us.live ||
    payload.markets.crypto.live ||
    payload.stocks.circle.live ||
    payload.stocks.google.live ||
    payload.stocks.tencent.live
  ) {
    cached = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
  }

  res.setHeader('Cache-Control', force ? 'private, no-store' : 'private, max-age=30');
  res.statusCode = 200;
  res.end(JSON.stringify(payload));
}
