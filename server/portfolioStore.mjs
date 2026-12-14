import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_FILE = path.resolve(__dirname, '../.local-portfolio.json');
const REDIS_KEY = 'watchlist:portfolio:v1';
const BLOB_PATHNAME = 'watchlist-portfolio-v1.json';

export const DEFAULT_PORTFOLIO = {
  updatedAt: new Date().toISOString(),
  cash: {
    USD: 40000,
    CNY: 100000,
    HKD: 0,
  },
  holdings: [
    { id: 'goog', symbol: 'GOOG', name: 'Google (GOOG)', currency: 'USD', shares: 116, avgCost: 301 },
    { id: 'crcl', symbol: 'CRCL', name: 'Circle', currency: 'USD', shares: 300, avgCost: 71 },
    { id: '0700', symbol: '0700.HK', name: '腾讯控股', currency: 'HKD', shares: 1000, avgCost: 430 },
  ],
};

function getUpstashConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) return { url, token };
  return null;
}

function getStorageDriver() {
  if (getUpstashConfig()) return 'upstash';
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return 'blob';
  return 'local';
}

function normalizeSymbol(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  if (/^\d{4,5}$/.test(s)) return `${s}.HK`;
  return s;
}

function clampNonNeg(val, fallback = 0) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Number(n.toFixed(6));
}

export function sanitizePortfolio(input) {
  const src = input && typeof input === 'object' ? input : {};
  const rawCash = src.cash && typeof src.cash === 'object' ? src.cash : {};
  const cash = {
    USD: clampNonNeg(rawCash.USD, 0),
    CNY: clampNonNeg(rawCash.CNY, 0),
    HKD: clampNonNeg(rawCash.HKD, 0),
  };

  const rawHoldings = Array.isArray(src.holdings) ? src.holdings : [];
  const holdings = [];
  for (let i = 0; i < Math.min(rawHoldings.length, 30); i++) {
    const item = rawHoldings[i];
    if (!item || typeof item !== 'object') continue;
    const symbol = normalizeSymbol(item.symbol);
    if (!symbol) continue;
    const rawCur = String(item.currency || '').toUpperCase();
    const currency =
      rawCur === 'USD' || rawCur === 'HKD' || rawCur === 'CNY'
        ? rawCur
        : symbol.endsWith('.HK')
          ? 'HKD'
          : 'USD';
    const name = String(item.name || symbol).trim().slice(0, 40) || symbol;
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().slice(0, 40)
        : `${symbol.toLowerCase().replace(/[^a-z0-9]/g, '')}_${i}`;
    holdings.push({
      id,
      symbol,
      name,
      currency,
      shares: clampNonNeg(item.shares, 0),
      avgCost: clampNonNeg(item.avgCost, 0),
    });
  }

  return {
    updatedAt: new Date().toISOString(),
    cash,
    holdings,
  };
}

export async function savePortfolio(data) {
  const clean = sanitizePortfolio(data);
  const driver = getStorageDriver();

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
    return { portfolio: clean, storageDriver: 'upstash' };
  }

  if (driver === 'blob') {
    const { put } = await import('@vercel/blob');
    await put(BLOB_PATHNAME, JSON.stringify(clean, null, 2), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    });
    return { portfolio: clean, storageDriver: 'blob' };
  }

  await fs.writeFile(LOCAL_FILE, JSON.stringify(clean, null, 2), 'utf8');
  return { portfolio: clean, storageDriver: 'local' };
}

export async function loadPortfolio() {
  const driver = getStorageDriver();

  if (driver === 'upstash') {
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
    if (!res.ok) throw new Error(`Upstash GET HTTP ${res.status}`);
    const json = await res.json();
    if (json?.result !== null && json?.result !== undefined) {
      const parsed = typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
      return { portfolio: sanitizePortfolio(parsed), storageDriver: 'upstash' };
    }
    return await savePortfolio(DEFAULT_PORTFOLIO);
  }

  if (driver === 'blob') {
    const { get, BlobNotFoundError } = await import('@vercel/blob');
    try {
      const res = await get(BLOB_PATHNAME, { access: 'private', useCache: false });
      if (res === null) {
        return await savePortfolio(DEFAULT_PORTFOLIO);
      }
      if (res.statusCode === 200 && res.stream) {
        const text = await new Response(res.stream).text();
        if (text) {
          const parsed = JSON.parse(text);
          return { portfolio: sanitizePortfolio(parsed), storageDriver: 'blob' };
        }
      }
      throw new Error(`Unexpected Blob GET status: ${res.statusCode}`);
    } catch (err) {
      if (err instanceof BlobNotFoundError || err?.name === 'BlobNotFoundError') {
        return await savePortfolio(DEFAULT_PORTFOLIO);
      }
      throw err;
    }
  }

  try {
    const raw = await fs.readFile(LOCAL_FILE, 'utf8');
    return { portfolio: sanitizePortfolio(JSON.parse(raw)), storageDriver: 'local' };
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return await savePortfolio(DEFAULT_PORTFOLIO);
    }
    throw err;
  }
}
