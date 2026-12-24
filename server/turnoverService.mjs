import {
  hasHistoryChanged,
  loadTurnoverHistory,
  mergeTurnoverSeries,
  saveTurnoverHistory,
} from './turnoverStore.mjs';

const MAX_STORE_DAYS = 400;
const HISTORY_FETCH_DAYS = 260;
const INCREMENTAL_FETCH_DAYS = 15;
const FULL_HISTORY_THRESHOLD = 240;

export const AUTO_SYNC_SCHEDULE_LABEL = '每日 08:30 / 16:30 / 23:30 (北京时间)';

function todayShanghaiDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function fetchEastmoneyTurnoverMap(secid, limit = HISTORY_FETCH_DAYS) {
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${encodeURIComponent(
    secid,
  )}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f56,f57&klt=101&fqt=0&end=20500101&lmt=${limit}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`Eastmoney ${secid} HTTP ${res.status}`);
  const json = await res.json();
  const map = new Map();
  for (const row of json?.data?.klines ?? []) {
    const [date, , amountRaw] = String(row).split(',');
    const amount = Number(amountRaw);
    if (!date || !Number.isFinite(amount) || amount <= 0) continue;
    map.set(date, amount);
  }
  return map;
}

async function fetchCnTurnover(existingSeries = []) {
  // Primary: Eastmoney SH (1.000001) + SZ (0.399106) + BJ (0.899050) daily turnover in trillion CNY
  const limit =
    existingSeries.length >= FULL_HISTORY_THRESHOLD ? INCREMENTAL_FETCH_DAYS : HISTORY_FETCH_DAYS;
  try {
    const [shMap, szMap, bjMap] = await Promise.all([
      fetchEastmoneyTurnoverMap('1.000001', limit),
      fetchEastmoneyTurnoverMap('0.399106', limit),
      fetchEastmoneyTurnoverMap('0.899050', limit).catch(() => new Map()),
    ]);
    const points = [];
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

async function fetchHkTurnover(existingSeries = []) {
  // Primary: Eastmoney HSI daily kline (f57 is HKEX Main Board total market turnover in HKD)
  const limit =
    existingSeries.length >= FULL_HISTORY_THRESHOLD ? INCREMENTAL_FETCH_DAYS : HISTORY_FETCH_DAYS;
  try {
    const map = await fetchEastmoneyTurnoverMap('100.HSI', limit);
    const points = [...map.entries()]
      .map(([date, amountHkd]) => ({ date, amount: Number((amountHkd / 1e8).toFixed(2)) }))
      .sort((a, b) => a.date.localeCompare(b.date));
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

async function fetchCboeYearCsv(year) {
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

  const byDay = new Map();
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

async function fetchUsTurnover(existingSeries = []) {
  const year = new Date().getUTCFullYear();
  let combined = [];

  try {
    combined = await fetchCboeYearCsv(year);
  } catch {
    // Early January or temporary failure — try previous year below
  }

  const mergedWithExisting = mergeTurnoverSeries(existingSeries, combined, MAX_STORE_DAYS);
  if (mergedWithExisting.length < HISTORY_FETCH_DAYS) {
    try {
      const prevYearPoints = await fetchCboeYearCsv(year - 1);
      combined = mergeTurnoverSeries(prevYearPoints, combined, MAX_STORE_DAYS);
    } catch {
      // Ignore if previous year fails when we already have current year data
    }
  }

  if (combined.length > 0) {
    return {
      points: combined.slice(-HISTORY_FETCH_DAYS),
      source: 'Cboe 官方全美日频汇总',
      live: true,
    };
  }

  return { points: [], source: 'Cboe 全美汇总', live: false };
}

async function fetchCryptoTurnover() {
  const date = todayShanghaiDate();

  // Primary: CoinPaprika Global (keyless, fast, includes 24h volume change %)
  try {
    const res = await fetch('https://api.coinpaprika.com/v1/global', {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error(`CoinPaprika HTTP ${res.status}`);
    const json = await res.json();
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
    const arr = await res.json();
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
    const json = await res.json();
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
    const json = await res.json();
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

function buildMarketItem({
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
}) {
  const latest = series.length > 0 ? series[series.length - 1] : null;
  const previous = series.length >= 2 ? series[series.length - 2] : null;

  let changePct = null;
  let changeBasis = 'none';

  if (latest && previous && previous.amount > 0) {
    changePct = Number((((latest.amount - previous.amount) / previous.amount) * 100).toFixed(2));
    changeBasis = 'prev_record';
  } else if (latest && rolling24hChangePct !== null && Number.isFinite(rolling24hChangePct)) {
    changePct = rolling24hChangePct;
    changeBasis = 'rolling_24h';
  }

  const avg5 =
    series.length >= 5
      ? Number((series.slice(-5).reduce((sum, pt) => sum + pt.amount, 0) / 5).toFixed(4))
      : null;

  const avg20 =
    series.length >= 20
      ? Number((series.slice(-20).reduce((sum, pt) => sum + pt.amount, 0) / 20).toFixed(4))
      : null;

  const vsAvg5Pct =
    latest && avg5 && avg5 > 0
      ? Number((((latest.amount - avg5) / avg5) * 100).toFixed(1))
      : null;

  const vsAvg20Pct =
    latest && avg20 && avg20 > 0
      ? Number((((latest.amount - avg20) / avg20) * 100).toFixed(1))
      : null;

  const volumeRatio20 =
    latest && avg20 && avg20 > 0 ? Number((latest.amount / avg20).toFixed(2)) : null;

  let statusLabel = '暂无数据';
  let statusTone = 'amber';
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
    avg20,
    vsAvg5Pct,
    vsAvg20Pct,
    volumeRatio20,
    history: series,
    recordedDays: series.length,
    statusLabel,
    statusTone,
    methodology,
    source,
    live,
  };
}

const STOCK_TARGETS = [
  {
    id: 'circle',
    symbol: 'CRCL',
    name: 'Circle',
    tencentCode: 'usCRCL.N',
    eastmoneySecid: '106.CRCL',
    timeZone: 'America/New_York',
  },
  {
    id: 'google',
    symbol: 'GOOG',
    name: 'Google',
    tencentCode: 'usGOOG.OQ',
    eastmoneySecid: '105.GOOG',
    timeZone: 'America/New_York',
  },
  {
    id: 'tencent',
    symbol: '0700.HK',
    name: '腾讯控股',
    tencentCode: 'hk00700',
    eastmoneySecid: '116.00700',
    timeZone: 'Asia/Hong_Kong',
  },
];

function formatUnixDateInTimeZone(unixSec, timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(unixSec * 1000));
}

function hasYtdStockCoverage(existingSeries) {
  if (!Array.isArray(existingSeries) || existingSeries.length === 0) return false;
  const year = new Date().getUTCFullYear();
  const earlyJanCutoff = `${year}-01-12`;
  const hasEarlyJan = existingSeries[0].date <= earlyJanCutoff;
  const currentYearDays = existingSeries.filter((pt) => pt.date.startsWith(`${year}-`)).length;
  const dayOfYear = Math.floor(
    (Date.now() - Date.UTC(year, 0, 1)) / 86_400_000,
  );
  // Rough lower bound: trading days are ~62% of calendar days
  const expectedMinDays = Math.max(1, Math.floor(dayOfYear * 0.55));
  return hasEarlyJan && currentYearDays >= Math.min(expectedMinDays, 200);
}

async function fetchYahooStockVolume(symbol, defaultTimeZone, fullBackfill) {
  const range = fullBackfill ? '2y' : '1mo';
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  let lastErr = null;

  for (const host of hosts) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(
        symbol,
      )}?interval=1d&range=${range}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(9000),
      });
      if (!res.ok) throw new Error(`Yahoo ${symbol} HTTP ${res.status}`);
      const json = await res.json();
      const result = json?.chart?.result?.[0];
      const timestamps = result?.timestamp;
      const volumes = result?.indicators?.quote?.[0]?.volume;
      if (!Array.isArray(timestamps) || !Array.isArray(volumes)) {
        throw new Error(`Yahoo ${symbol} missing volume series`);
      }

      const tz = result?.meta?.exchangeTimezoneName || defaultTimeZone;
      const byDate = new Map();
      for (let i = 0; i < timestamps.length; i++) {
        const ts = Number(timestamps[i]);
        const volShares = Number(volumes[i]);
        if (!Number.isFinite(ts) || !Number.isFinite(volShares) || volShares <= 0) continue;
        const date = formatUnixDateInTimeZone(ts, tz);
        // Store in 万股 (10,000 shares)
        byDate.set(date, { date, amount: Number((volShares / 1e4).toFixed(4)) });
      }
      const points = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
      if (points.length > 0) {
        return { points, source: 'Yahoo Finance 日频', live: true };
      }
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr ?? new Error(`Yahoo ${symbol} failed`);
}

async function fetchEastmoneyStockVolume(secid, limit) {
  const url = `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${encodeURIComponent(
    secid,
  )}&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f56&klt=101&fqt=0&end=20500101&lmt=${limit}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Eastmoney ${secid} HTTP ${res.status}`);
  const json = await res.json();
  const byDate = new Map();
  for (const row of json?.data?.klines ?? []) {
    const [date, volRaw] = String(row).split(',');
    const volShares = Number(volRaw);
    if (!date || !Number.isFinite(volShares) || volShares <= 0) continue;
    byDate.set(date, { date, amount: Number((volShares / 1e4).toFixed(4)) });
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

async function fetchTencentStockVolume(tencentCode, limit) {
  const url = `https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=${encodeURIComponent(
    tencentCode,
  )},day,,,${limit},qfq`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Tencent ${tencentCode} HTTP ${res.status}`);
  const json = await res.json();
  const stockData = json?.data?.[tencentCode];
  const rows = stockData?.qfqday || stockData?.day || [];
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`Tencent ${tencentCode} empty kline`);
  }
  const byDate = new Map();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const date = String(row[0] || '').trim();
    const volShares = Number(row[5]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(volShares) || volShares <= 0) continue;
    byDate.set(date, { date, amount: Number((volShares / 1e4).toFixed(4)) });
  }
  const points = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (points.length === 0) throw new Error(`Tencent ${tencentCode} no valid volume rows`);
  return { points, source: '腾讯行情日频', live: true };
}

async function fetchStockVolume(target, existingSeries = []) {
  const fullBackfill = !hasYtdStockCoverage(existingSeries);
  const limit = fullBackfill ? 300 : 25;

  // Primary: Tencent Finance daily K-line (fast from hkg1, no 429 rate-limit)
  try {
    return await fetchTencentStockVolume(target.tencentCode, limit);
  } catch {
    // Fallback to Yahoo Finance
  }

  // Fallback 1: Yahoo Finance chart API
  try {
    return await fetchYahooStockVolume(target.symbol, target.timeZone, fullBackfill);
  } catch {
    // Fallback to Eastmoney
  }

  // Fallback 2: Eastmoney daily K-line
  try {
    const points = await fetchEastmoneyStockVolume(target.eastmoneySecid, limit);
    if (points.length > 0) {
      return { points, source: '东方财富日频', live: true };
    }
  } catch {
    // All sources failed
  }

  return { points: [], source: '日成交量', live: false };
}

function buildStockVolumeItem({ id, symbol, name, series, source, live }) {
  const latest = series.length > 0 ? series[series.length - 1] : null;
  const previous = series.length >= 2 ? series[series.length - 2] : null;

  const changePct =
    latest && previous && previous.amount > 0
      ? Number((((latest.amount - previous.amount) / previous.amount) * 100).toFixed(2))
      : null;

  const avg5 =
    series.length >= 5
      ? Number((series.slice(-5).reduce((sum, pt) => sum + pt.amount, 0) / 5).toFixed(4))
      : null;

  const avg20 =
    series.length >= 20
      ? Number((series.slice(-20).reduce((sum, pt) => sum + pt.amount, 0) / 20).toFixed(4))
      : null;

  const vsAvg5Pct =
    latest && avg5 && avg5 > 0
      ? Number((((latest.amount - avg5) / avg5) * 100).toFixed(1))
      : null;

  const vsAvg20Pct =
    latest && avg20 && avg20 > 0
      ? Number((((latest.amount - avg20) / avg20) * 100).toFixed(1))
      : null;

  const volumeRatio5 =
    latest && avg5 && avg5 > 0 ? Number((latest.amount / avg5).toFixed(2)) : null;

  const volumeRatio20 =
    latest && avg20 && avg20 > 0 ? Number((latest.amount / avg20).toFixed(2)) : null;

  const currentYearPrefix = `${new Date().getUTCFullYear()}-`;
  const ytdSeries = series.filter((pt) => pt.date.startsWith(currentYearPrefix));
  const ytdDays = ytdSeries.length;
  const ytdAvg =
    ytdDays > 0
      ? Number((ytdSeries.reduce((sum, pt) => sum + pt.amount, 0) / ytdDays).toFixed(4))
      : null;

  return {
    id,
    symbol,
    name,
    unit: '万股',
    latest,
    previous,
    changePct,
    avg5,
    avg20,
    vsAvg5Pct,
    vsAvg20Pct,
    volumeRatio5,
    volumeRatio20,
    ytdAvg,
    ytdDays,
    history: series,
    recordedDays: series.length,
    source,
    live,
  };
}

export async function buildTurnoverPayload() {
  const { history: stored, storageDriver, readOk } = await loadTurnoverHistory();
  const [cnRes, hkRes, usRes, cryptoRes, circleRes, googleRes, tencentRes] = await Promise.all([
    fetchCnTurnover(stored.cn),
    fetchHkTurnover(stored.hk),
    fetchUsTurnover(stored.us),
    fetchCryptoTurnover(),
    fetchStockVolume(STOCK_TARGETS[0], stored.stocks?.circle),
    fetchStockVolume(STOCK_TARGETS[1], stored.stocks?.google),
    fetchStockVolume(STOCK_TARGETS[2], stored.stocks?.tencent),
  ]);

  const mergedHistory = {
    updatedAt: new Date().toISOString(),
    cn: mergeTurnoverSeries(stored.cn, cnRes.points, MAX_STORE_DAYS),
    hk: mergeTurnoverSeries(stored.hk, hkRes.points, MAX_STORE_DAYS),
    us: mergeTurnoverSeries(stored.us, usRes.points, MAX_STORE_DAYS),
    crypto: mergeTurnoverSeries(
      stored.crypto,
      cryptoRes.point ? [cryptoRes.point] : [],
      MAX_STORE_DAYS,
    ),
    stocks: {
      circle: mergeTurnoverSeries(stored.stocks?.circle, circleRes.points, MAX_STORE_DAYS),
      google: mergeTurnoverSeries(stored.stocks?.google, googleRes.points, MAX_STORE_DAYS),
      tencent: mergeTurnoverSeries(stored.stocks?.tencent, tencentRes.points, MAX_STORE_DAYS),
    },
  };

  if (!readOk) {
    console.warn('[turnover] skipping cloud write because initial storage read failed');
  } else if (hasHistoryChanged(stored, mergedHistory)) {
    try {
      await saveTurnoverHistory(mergedHistory);
    } catch {
      // Never block API response if cloud storage write fails transiently
    }
  }

  return {
    fetchedAt: new Date().toISOString(),
    storageDriver,
    autoSyncSchedule: AUTO_SYNC_SCHEDULE_LABEL,
    markets: {
      cn: buildMarketItem({
        id: 'cn',
        code: 'CN',
        name: 'A股',
        subtitle: 'MAINLAND CHINA',
        unit: '万亿人民币',
        metricLabel: '日成交额',
        methodology:
          '沪、深、京三市股票成交额合计（上交所 + 深交所 + 北证，东方财富日频口径）；人民币口径，按 A 股交易日',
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
        methodology:
          '港交所主板全市场成交额，包含股票、ETF、权证、牛熊证等证券；港元口径，按香港交易日',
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
        methodology:
          '全美现金证券市场：各交易所及 FINRA TRF 汇总（Cboe 官方日频统计），含股票与 ETP，不含期权期货',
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
        methodology:
          '全球加密货币市场 24H 总成交额（全网现货与聚合市场汇总）；美元口径，每日后台定时自动归档至云端',
        series: mergedHistory.crypto,
        source: cryptoRes.source,
        live: cryptoRes.live,
        rolling24hChangePct: cryptoRes.rolling24hChangePct,
      }),
    },
    stocks: {
      circle: buildStockVolumeItem({
        id: 'circle',
        symbol: 'CRCL',
        name: 'Circle',
        series: mergedHistory.stocks.circle,
        source: circleRes.source,
        live: circleRes.live,
      }),
      google: buildStockVolumeItem({
        id: 'google',
        symbol: 'GOOG',
        name: 'Google',
        series: mergedHistory.stocks.google,
        source: googleRes.source,
        live: googleRes.live,
      }),
      tencent: buildStockVolumeItem({
        id: 'tencent',
        symbol: '0700.HK',
        name: '腾讯控股',
        series: mergedHistory.stocks.tencent,
        source: tencentRes.source,
        live: tencentRes.live,
      }),
    },
  };
}
