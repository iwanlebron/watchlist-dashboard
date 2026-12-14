import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth } from '../server/auth.mjs';
import {
  hasHistoryChanged,
  loadTurnoverHistory,
  mergeTurnoverSeries,
  saveTurnoverHistory,
  type StoredTurnoverHistory,
  type TurnoverPoint,
} from '../server/turnoverStore.mjs';

export interface MarketTurnoverItem {
  id: 'cn' | 'hk' | 'us' | 'crypto';
  code: 'CN' | 'HK' | 'US' | 'CR';
  name: string;
  subtitle: string;
  unit: '万亿人民币' | '亿港元' | '亿美元';
  metricLabel: '日成交额' | '24H 成交额';
  latest: TurnoverPoint | null;
  previous: TurnoverPoint | null;
  changePct: number | null;
  changeBasis: 'prev_record' | 'rolling_24h' | 'none';
  avg5: number | null;
  history: TurnoverPoint[];
  recordedDays: number;
  statusLabel: string;
  statusTone: 'emerald' | 'amber' | 'sky';
  methodology: string;
  source: string;
  live: boolean;
}

export interface TurnoverApiResponse {
  fetchedAt: string;
  storageDriver: 'upstash' | 'blob' | 'local';
  markets: {
    cn: MarketTurnoverItem;
    hk: MarketTurnoverItem;
    us: MarketTurnoverItem;
    crypto: MarketTurnoverItem;
  };
}

const CACHE_TTL_MS = 5 * 60_000;
let cached: { expiresAt: number; payload: TurnoverApiResponse } | null = null;

function todayShanghaiDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function fetchEastmoneyTurnoverMap(secid: string): Promise<Map<string, number>> {
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${encodeURIComponent(
    secid,
  )}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f56,f57&klt=101&fqt=0&end=20500101&lmt=35`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Eastmoney ${secid} HTTP ${res.status}`);
  const json = (await res.json()) as { data?: { klines?: string[] } };
  const map = new Map<string, number>();
  for (const row of json?.data?.klines ?? []) {
    const [date, , amountRaw] = row.split(',');
    const amount = Number(amountRaw);
    if (!date || !Number.isFinite(amount) || amount <= 0) continue;
    map.set(date, amount);
  }
  return map;
}

async function fetchCnTurnover(): Promise<{
  points: TurnoverPoint[];
  source: string;
  live: boolean;
}> {
  // Primary: Eastmoney SH (1.000001) + SZ (0.399106) + BJ (0.899050) daily turnover in trillion CNY
  try {
    const [shMap, szMap, bjMap] = await Promise.all([
      fetchEastmoneyTurnoverMap('1.000001'),
      fetchEastmoneyTurnoverMap('0.399106'),
      fetchEastmoneyTurnoverMap('0.899050').catch(() => new Map<string, number>()),
    ]);
    const points: TurnoverPoint[] = [];
    for (const [date, shAmt] of shMap.entries()) {
      const szAmt = szMap.get(date);
      if (szAmt === undefined) continue;
      const bjAmt = bjMap.get(date) ?? 0;
      const totalTrillionCny = (shAmt + szAmt + bjAmt) / 1e12;
      if (Number.isFinite(totalTrillionCny) && totalTrillionCny > 0) {
        points.push({ date, amount: Number(totalTrillionCny.toFixed(4)) });
      }
    }
    points.sort((a, b) => a.date.localeCompare(b.date));
    if (points.length > 0) {
      return { points, source: '沪深京三市 · 东方财富', live: true };
    }
  } catch {
    // Fall through to Tencent backup
  }

  // Fallback: Tencent Finance realtime SH + SZ + BJ turnover
  try {
    const res = await fetch('https://qt.gtimg.cn/q=sh000001,sz399106,bj899050', {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`Tencent CN HTTP ${res.status}`);
    const text = await res.text();
    let dateStr = '';
    let totalWan = 0;
    let validCount = 0;
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/"([^"]+)"/);
      if (!match) continue;
      const parts = match[1].split('~');
      const rawTs = (parts[30] || '').trim();
      const d =
        rawTs.length >= 8 && /^\d{8}/.test(rawTs)
          ? `${rawTs.slice(0, 4)}-${rawTs.slice(4, 6)}-${rawTs.slice(6, 8)}`
          : '';
      const amtWan = Number(parts[37]);
      if (d && Number.isFinite(amtWan) && amtWan > 0) {
        if (!dateStr) dateStr = d;
        if (d === dateStr) {
          totalWan += amtWan;
          validCount++;
        }
      }
    }
    if (dateStr && validCount >= 2 && totalWan > 0) {
      return {
        points: [{ date: dateStr, amount: Number((totalWan / 1e8).toFixed(4)) }],
        source: '沪深京三市 · 腾讯行情',
        live: true,
      };
    }
  } catch {
    // Fall through
  }

  return { points: [], source: '沪深京三市', live: false };
}

async function fetchHkTurnover(): Promise<{
  points: TurnoverPoint[];
  source: string;
  live: boolean;
}> {
  // Primary: Eastmoney HSI daily kline (f57 is HKEX Main Board total market turnover in HKD)
  try {
    const url =
      'https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=100.HSI&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f56,f57&klt=101&fqt=0&end=20500101&lmt=35';
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Eastmoney HTTP ${res.status}`);
    const json = (await res.json()) as { data?: { klines?: string[] } };
    const klines = json?.data?.klines ?? [];
    const points: TurnoverPoint[] = [];
    for (const row of klines) {
      const [date, , amountHkdRaw] = row.split(',');
      const amountHkd = Number(amountHkdRaw);
      if (!date || !Number.isFinite(amountHkd) || amountHkd <= 0) continue;
      points.push({ date, amount: Number((amountHkd / 1e8).toFixed(2)) });
    }
    if (points.length > 0) {
      return { points, source: '港交所大市 · 东方财富', live: true };
    }
  } catch {
    // Fall through to Tencent backup
  }

  // Fallback: Tencent Finance realtime HSI market turnover
  try {
    const res = await fetch('https://qt.gtimg.cn/q=r_hkHSI', {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`Tencent HTTP ${res.status}`);
    const text = await res.text();
    const match = text.match(/"([^"]+)"/);
    if (match) {
      const parts = match[1].split('~');
      const rawDate = (parts[30] || '').split(' ')[0].replace(/\//g, '-');
      const amountWan = Number(parts[37]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate) && Number.isFinite(amountWan) && amountWan > 0) {
        return {
          points: [{ date: rawDate, amount: Number((amountWan / 1e4).toFixed(2)) }],
          source: '港交所大市 · 腾讯行情',
          live: true,
        };
      }
    }
  } catch {
    // Fall through
  }

  return { points: [], source: '港交所大市', live: false };
}

async function fetchCboeYearCsv(year: number): Promise<TurnoverPoint[]> {
  const url = `https://cdn.cboe.com/resources/us/equities/market-statistics/historical-market-volume/market_history_${year}.csv`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'text/csv,*/*' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`Cboe ${year} HTTP ${res.status}`);
  const text = await res.text();
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const dayIdx = header.findIndex((h) => h === 'day' || h === 'date');
  const notionalIdx = header.findIndex((h) => h === 'total notional');
  if (dayIdx < 0 || notionalIdx < 0) return [];

  const byDay = new Map<string, number>();
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    const day = (cols[dayIdx] || '').trim();
    const notional = Number(cols[notionalIdx]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(notional) || notional <= 0) continue;
    byDay.set(day, (byDay.get(day) || 0) + notional);
  }

  return [...byDay.entries()]
    .map(([date, totalUsd]) => ({ date, amount: Number((totalUsd / 1e8).toFixed(2)) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

async function fetchUsTurnover(): Promise<{
  points: TurnoverPoint[];
  source: string;
  live: boolean;
}> {
  const year = new Date().getUTCFullYear();
  let combined: TurnoverPoint[] = [];

  try {
    combined = await fetchCboeYearCsv(year);
  } catch {
    // Early January or temporary failure — try previous year below
  }

  if (combined.length < 30) {
    try {
      const prevYearPoints = await fetchCboeYearCsv(year - 1);
      combined = mergeTurnoverSeries(prevYearPoints, combined, 60);
    } catch {
      // Ignore if previous year fails when we already have current year data
    }
  }

  if (combined.length > 0) {
    return {
      points: combined.slice(-35),
      source: 'Cboe 官方全美日频汇总',
      live: true,
    };
  }

  return { points: [], source: 'Cboe 全美汇总', live: false };
}

async function fetchCryptoTurnover(): Promise<{
  point: TurnoverPoint | null;
  rolling24hChangePct: number | null;
  source: string;
  live: boolean;
}> {
  const date = todayShanghaiDate();

  // Primary: CoinPaprika Global (keyless, fast, includes 24h volume change %)
  try {
    const res = await fetch('https://api.coinpaprika.com/v1/global', {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`CoinPaprika HTTP ${res.status}`);
    const json = (await res.json()) as {
      volume_24h_usd?: number;
      volume_24h_change_24h?: number;
    };
    const volUsd = Number(json?.volume_24h_usd);
    if (Number.isFinite(volUsd) && volUsd > 0) {
      const change = Number(json?.volume_24h_change_24h);
      return {
        point: { date, amount: Number((volUsd / 1e8).toFixed(2)) },
        rolling24hChangePct: Number.isFinite(change) ? Number(change.toFixed(2)) : null,
        source: 'CoinPaprika 全网汇总',
        live: true,
      };
    }
  } catch {
    // Fallback to CoinLore
  }

  // Fallback 1: CoinLore Global
  try {
    const res = await fetch('https://api.coinlore.net/api/global/', {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`CoinLore HTTP ${res.status}`);
    const arr = (await res.json()) as Array<{
      total_volume?: number | string;
      volume_change?: number | string;
    }>;
    const first = arr?.[0];
    const volUsd = Number(first?.total_volume);
    if (Number.isFinite(volUsd) && volUsd > 0) {
      const change = Number(first?.volume_change);
      return {
        point: { date, amount: Number((volUsd / 1e8).toFixed(2)) },
        rolling24hChangePct: Number.isFinite(change) ? Number(change.toFixed(2)) : null,
        source: 'CoinLore 全网汇总',
        live: true,
      };
    }
  } catch {
    // Fallback to Alternative.me
  }

  // Fallback 2: Alternative.me Global
  try {
    const res = await fetch('https://api.alternative.me/v2/global/', {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`Alternative.me HTTP ${res.status}`);
    const json = (await res.json()) as {
      data?: { quotes?: { USD?: { total_volume_24h?: number } } };
    };
    const volUsd = Number(json?.data?.quotes?.USD?.total_volume_24h);
    if (Number.isFinite(volUsd) && volUsd > 0) {
      return {
        point: { date, amount: Number((volUsd / 1e8).toFixed(2)) },
        rolling24hChangePct: null,
        source: 'Alternative.me 全网汇总',
        live: true,
      };
    }
  } catch {
    // Fallback to CoinGecko
  }

  // Fallback 3: CoinGecko Global
  try {
    const res = await fetch('https://api.coingecko.com/api/v3/global', {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`CoinGecko HTTP ${res.status}`);
    const json = (await res.json()) as {
      data?: { total_volume?: { usd?: number } };
    };
    const volUsd = Number(json?.data?.total_volume?.usd);
    if (Number.isFinite(volUsd) && volUsd > 0) {
      return {
        point: { date, amount: Number((volUsd / 1e8).toFixed(2)) },
        rolling24hChangePct: null,
        source: 'CoinGecko 全网汇总',
        live: true,
      };
    }
  } catch {
    // All crypto sources failed
  }

  return { point: null, rolling24hChangePct: null, source: '全球加密汇总', live: false };
}

function buildMarketItem(params: {
  id: 'cn' | 'hk' | 'us' | 'crypto';
  code: 'CN' | 'HK' | 'US' | 'CR';
  name: string;
  subtitle: string;
  unit: '万亿人民币' | '亿港元' | '亿美元';
  metricLabel: '日成交额' | '24H 成交额';
  methodology: string;
  series: TurnoverPoint[];
  source: string;
  live: boolean;
  rolling24hChangePct?: number | null;
}): MarketTurnoverItem {
  const {
    id,
    code,
    name,
    subtitle,
    unit,
    metricLabel,
    methodology,
    series,
    source,
    live,
    rolling24hChangePct = null,
  } = params;

  const latest = series.length > 0 ? series[series.length - 1] : null;
  const previous = series.length >= 2 ? series[series.length - 2] : null;

  let changePct: number | null = null;
  let changeBasis: 'prev_record' | 'rolling_24h' | 'none' = 'none';

  if (latest && previous && previous.amount > 0) {
    changePct = Number((((latest.amount - previous.amount) / previous.amount) * 100).toFixed(2));
    changeBasis = 'prev_record';
  } else if (latest && rolling24hChangePct !== null && Number.isFinite(rolling24hChangePct)) {
    changePct = rolling24hChangePct;
    changeBasis = 'rolling_24h';
  }

  const avg5 =
    series.length >= 5
      ? Number(
          (series.slice(-5).reduce((sum, pt) => sum + pt.amount, 0) / 5).toFixed(4),
        )
      : null;

  let statusLabel = '暂无数据';
  let statusTone: 'emerald' | 'amber' | 'sky' = 'amber';
  if (id === 'crypto') {
    if (live && series.length >= 2) {
      statusLabel = '逐日归档';
      statusTone = 'emerald';
    } else if (live) {
      statusLabel = '实时 24H';
      statusTone = 'sky';
    } else if (latest) {
      statusLabel = '历史快照';
      statusTone = 'amber';
    }
  } else {
    if (live) {
      statusLabel = '已核验';
      statusTone = 'emerald';
    } else if (latest) {
      statusLabel = '历史快照';
      statusTone = 'amber';
    }
  }

  return {
    id,
    code,
    name,
    subtitle,
    unit,
    metricLabel,
    latest,
    previous,
    changePct,
    changeBasis,
    avg5,
    history: series.slice(-30),
    recordedDays: series.length,
    statusLabel,
    statusTone,
    methodology,
    source,
    live,
  };
}

export async function buildTurnoverPayload(): Promise<TurnoverApiResponse> {
  const [{ history: stored, storageDriver }, cnRes, hkRes, usRes, cryptoRes] = await Promise.all([
    loadTurnoverHistory(),
    fetchCnTurnover(),
    fetchHkTurnover(),
    fetchUsTurnover(),
    fetchCryptoTurnover(),
  ]);

  const mergedHistory: StoredTurnoverHistory = {
    updatedAt: new Date().toISOString(),
    cn: mergeTurnoverSeries(stored.cn, cnRes.points, 90),
    hk: mergeTurnoverSeries(stored.hk, hkRes.points, 90),
    us: mergeTurnoverSeries(stored.us, usRes.points, 90),
    crypto: mergeTurnoverSeries(
      stored.crypto,
      cryptoRes.point ? [cryptoRes.point] : [],
      90,
    ),
  };

  if (hasHistoryChanged(stored, mergedHistory)) {
    try {
      await saveTurnoverHistory(mergedHistory);
    } catch {
      // Never block API response if cloud storage write fails transiently
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    storageDriver,
    markets: {
      cn: buildMarketItem({
        id: 'cn',
        code: 'CN',
        name: 'A股',
        subtitle: 'MAINLAND CHINA',
        unit: '万亿人民币',
        metricLabel: '日成交额',
        methodology: '沪、深、京三市股票成交额合计（上交所 + 深交所 + 北证，东方财富日频口径）；人民币口径，按 A 股交易日',
        series: mergedHistory.cn,
        source: cnRes.source,
        live: cnRes.live,
      }),
      hk: buildMarketItem({
        id: 'hk',
        code: 'HK',
        name: '港股',
        subtitle: 'HONG KONG',
        unit: '亿港元',
        metricLabel: '日成交额',
        methodology: '港交所主板全市场成交额，包含股票、ETF、权证、牛熊证等证券；港元口径，按香港交易日',
        series: mergedHistory.hk,
        source: hkRes.source,
        live: hkRes.live,
      }),
      us: buildMarketItem({
        id: 'us',
        code: 'US',
        name: '美股',
        subtitle: 'UNITED STATES',
        unit: '亿美元',
        metricLabel: '日成交额',
        methodology: '全美现金证券市场：各交易所及 FINRA TRF 汇总（Cboe 官方日频统计），含股票与 ETP，不含期权期货',
        series: mergedHistory.us,
        source: usRes.source,
        live: usRes.live,
      }),
      crypto: buildMarketItem({
        id: 'crypto',
        code: 'CR',
        name: '加密',
        subtitle: 'CRYPTO GLOBAL',
        unit: '亿美元',
        metricLabel: '24H 成交额',
        methodology: '全球加密货币市场 24H 总成交额（全网现货与聚合市场汇总）；美元口径，每日自动归档至云端',
        series: mergedHistory.crypto,
        source: cryptoRes.source,
        live: cryptoRes.live,
        rolling24hChangePct: cryptoRes.rolling24hChangePct,
      }),
    },
  };
}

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
    payload.markets.crypto.live
  ) {
    cached = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
  }

  res.setHeader('Cache-Control', force ? 'private, no-store' : 'private, max-age=30');
  res.statusCode = 200;
  res.end(JSON.stringify(payload));
}
