import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_FILE = path.resolve(__dirname, '../.local-turnover-history.json');
const REDIS_KEY = 'watchlist:turnover:v1';
const BLOB_PATHNAME = 'watchlist-turnover-v1.json';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function getUpstashConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) return { url, token };
  return null;
}

export function getTurnoverStorageDriver() {
  if (getUpstashConfig()) return 'upstash';
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return 'blob';
  return 'local';
}

function sanitizeSeries(raw, maxDays = 400) {
  if (!Array.isArray(raw)) return [];
  const map = new Map();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const date = typeof item.date === 'string' ? item.date.trim() : '';
    const amount = Number(item.amount);
    if (!DATE_RE.test(date) || !Number.isFinite(amount) || amount <= 0) continue;
    map.set(date, { date, amount: Number(amount.toFixed(4)) });
  }
  return [...map.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-maxDays);
}

export function sanitizeTurnoverHistory(input) {
  const src = input && typeof input === 'object' ? input : {};
  const rawStocks = src.stocks && typeof src.stocks === 'object' ? src.stocks : {};
  return {
    updatedAt:
      typeof src.updatedAt === 'string' && src.updatedAt
        ? src.updatedAt
        : new Date().toISOString(),
    cn: sanitizeSeries(src.cn),
    hk: sanitizeSeries(src.hk),
    us: sanitizeSeries(src.us),
    crypto: sanitizeSeries(src.crypto),
    stocks: {
      circle: sanitizeSeries(rawStocks.circle),
      google: sanitizeSeries(rawStocks.google),
      tencent: sanitizeSeries(rawStocks.tencent),
    },
  };
}

export function mergeTurnoverSeries(existing, incoming, maxDays = 400) {
  const map = new Map();
  for (const pt of sanitizeSeries(existing, maxDays)) {
    map.set(pt.date, pt);
  }
  for (const pt of sanitizeSeries(incoming, maxDays)) {
    map.set(pt.date, pt);
  }
  return [...map.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-maxDays);
}

function seriesDiffers(prev, next) {
  if (prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i++) {
    if (prev[i].date !== next[i].date) return true;
    if (Math.abs(prev[i].amount - next[i].amount) >= 0.0005) return true;
  }
  return false;
}

export function hasHistoryChanged(prev, next) {
  return (
    seriesDiffers(prev.cn, next.cn) ||
    seriesDiffers(prev.hk, next.hk) ||
    seriesDiffers(prev.us, next.us) ||
    seriesDiffers(prev.crypto, next.crypto) ||
    seriesDiffers(prev.stocks?.circle ?? [], next.stocks?.circle ?? []) ||
    seriesDiffers(prev.stocks?.google ?? [], next.stocks?.google ?? []) ||
    seriesDiffers(prev.stocks?.tencent ?? [], next.stocks?.tencent ?? [])
  );
}

export async function loadTurnoverHistory() {
  const driver = getTurnoverStorageDriver();
  const empty = sanitizeTurnoverHistory({});

  if (driver === 'upstash') {
    try {
      const { url, token } = getUpstashConfig();
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['GET', REDIS_KEY]),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return { history: empty, storageDriver: 'upstash', readOk: false };
      }
      const json = await res.json();
      if (json?.result !== null && json?.result !== undefined) {
        const parsed = typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
        return { history: sanitizeTurnoverHistory(parsed), storageDriver: 'upstash', readOk: true };
      }
      return { history: empty, storageDriver: 'upstash', readOk: true };
    } catch {
      return { history: empty, storageDriver: 'upstash', readOk: false };
    }
  }

  if (driver === 'blob') {
    try {
      const { get, BlobNotFoundError } = await import('@vercel/blob');
      try {
        const res = await get(BLOB_PATHNAME, { access: 'private', useCache: false });
        if (res === null) {
          return { history: empty, storageDriver: 'blob', readOk: true };
        }
        if (res.statusCode === 200 && res.stream) {
          const text = await new Response(res.stream).text();
          if (text) {
            return { history: sanitizeTurnoverHistory(JSON.parse(text)), storageDriver: 'blob', readOk: true };
          }
        }
        return { history: empty, storageDriver: 'blob', readOk: false };
      } catch (err) {
        if (err instanceof BlobNotFoundError || err?.name === 'BlobNotFoundError') {
          return { history: empty, storageDriver: 'blob', readOk: true };
        }
        return { history: empty, storageDriver: 'blob', readOk: false };
      }
    } catch {
      return { history: empty, storageDriver: 'blob', readOk: false };
    }
  }

  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf8');
    return { history: sanitizeTurnoverHistory(JSON.parse(raw)), storageDriver: 'local', readOk: true };
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return { history: empty, storageDriver: 'local', readOk: true };
    }
    return { history: empty, storageDriver: 'local', readOk: false };
  }
}

export async function saveTurnoverHistory(data) {
  const clean = {
    ...sanitizeTurnoverHistory(data),
    updatedAt: new Date().toISOString(),
  };
  const driver = getTurnoverStorageDriver();

  if (driver === 'upstash') {
    const { url, token } = getUpstashConfig();
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', REDIS_KEY, JSON.stringify(clean)]),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Upstash SET HTTP ${res.status}`);
    return { history: clean, storageDriver: 'upstash' };
  }

  if (driver === 'blob') {
    const { put } = await import('@vercel/blob');
    await put(BLOB_PATHNAME, JSON.stringify(clean, null, 2), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    });
    return { history: clean, storageDriver: 'blob' };
  }

  await fs.writeFile(LOCAL_FILE, JSON.stringify(clean, null, 2), 'utf8');
  return { history: clean, storageDriver: 'local' };
}
