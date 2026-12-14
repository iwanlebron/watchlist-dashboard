import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth } from '../server/auth.mjs';

const DEFAULT_SOFR_TO_RRR_SPREAD_BPS = 44;

const PEER_METADATA: Record<
  string,
  {
    symbol: string;
    name: string;
    category: 'crypto_ally' | 'rate_platform' | 'payment_rail';
    categoryLabel: string;
    forwardEvEbitdaRef: string;
    forwardEvNetRevRef: string;
    rationale: string;
  }
> = {
  CRCL: {
    symbol: 'CRCL',
    name: 'Circle Internet Group',
    category: 'crypto_ally',
    categoryLabel: '稳定币基础设施',
    forwardEvEbitdaRef: '18x–22x (经常性)',
    forwardEvNetRevRef: '9x–12x RLDC',
    rationale: '核心利差 + 支付网络混合体，估值锚定经常性 RLDC 与利率对冲能力。',
  },
  COIN: {
    symbol: 'COIN',
    name: 'Coinbase Global',
    category: 'crypto_ally',
    categoryLabel: '加密与分销盟友',
    forwardEvEbitdaRef: '14x–20x',
    forwardEvNetRevRef: '5x–8x',
    rationale: 'USDC 最大分销盟友，吸纳平台内 100% 净息差及平台外 50% 分成；比价效应极强。',
  },
  HOOD: {
    symbol: 'HOOD',
    name: 'Robinhood Markets',
    category: 'crypto_ally',
    categoryLabel: '加密与分销盟友',
    forwardEvEbitdaRef: '18x–25x',
    forwardEvNetRevRef: '8x–11x',
    rationale: '同样兼具加密交易 Beta 与客户闲置资金利差收入。',
  },
  IBKR: {
    symbol: 'IBKR',
    name: 'Interactive Brokers',
    category: 'rate_platform',
    categoryLabel: '利差金融平台',
    forwardEvEbitdaRef: '16x–21x',
    forwardEvNetRevRef: '7x–9x',
    rationale: '高利润率、强利率敏感性平台标杆，适合校准降息周期倍数波动规律。',
  },
  SCHW: {
    symbol: 'SCHW',
    name: 'Charles Schwab',
    category: 'rate_platform',
    categoryLabel: '利差金融平台',
    forwardEvEbitdaRef: '13x–17x',
    forwardEvNetRevRef: '5x–7x',
    rationale: '传统现金扫单息差巨擘，展示稳态现金托管业务估值中枢。',
  },
  V: {
    symbol: 'V',
    name: 'Visa Inc.',
    category: 'payment_rail',
    categoryLabel: '支付清算网络',
    forwardEvEbitdaRef: '22x–26x',
    forwardEvNetRevRef: '14x–17x',
    rationale: '全球清算网络估值天花板，映射 CPN/CCTP 成熟后的远期估值想象空间。',
  },
  PYPL: {
    symbol: 'PYPL',
    name: 'PayPal Holdings',
    category: 'payment_rail',
    categoryLabel: '支付清算网络',
    forwardEvEbitdaRef: '9x–12x',
    forwardEvNetRevRef: '2.5x–4x',
    rationale: '同时运营 PYUSD 稳定币的成熟支付平台，反映稳定币竞争下沉的估值约束。',
  },
};

const FALLBACK_MARKET: MarketDataResponse = {
  source: 'fallback',
  fetchedAt: new Date().toISOString(),
  quote: {
    symbol: 'CRCL',
    name: 'Circle Internet Group, Inc.',
    exchange: 'NYSE',
    price: 53.2,
    prevClose: 53.2,
    change: 0,
    changePct: 0,
    dayHigh: 54.0,
    dayLow: 52.1,
    fiftyTwoWeekHigh: 158.0,
    fiftyTwoWeekLow: 42.0,
    volume: 6500000,
    marketState: 'REGULAR',
    updatedAt: new Date().toISOString(),
  },
  history: [],
  intraday: [],
  peers: [],
  crclCoinRatio: [],
};

const FALLBACK_RATES: RatesDataResponse = {
  source: 'fallback',
  fetchedAt: new Date().toISOString(),
  sofr: { latest: 3.98, date: new Date().toISOString().slice(0, 10), change30dBps: -8 },
  effr: { latest: 3.95, date: new Date().toISOString().slice(0, 10), change30dBps: -5 },
  dgs3mo: { latest: 3.92, date: new Date().toISOString().slice(0, 10), change30dBps: -6 },
  impliedRrrPct: 3.54,
  history: [],
};

const FALLBACK_STABLECOINS: StablecoinDataResponse = {
  source: 'fallback',
  fetchedAt: new Date().toISOString(),
  totalMarketB: 280.0,
  usdc: {
    currentB: 73.9,
    qtdAvgB: 73.3,
    sharePct: 26.4,
    change7dB: 0.4,
    change7dPct: 0.54,
    change30dB: 1.2,
    change30dPct: 1.65,
    arcChainB: 1.93,
    chains: [],
    history: [],
  },
  eurcB: 0.41,
  peers: [],
};

const FALLBACK_ARC: ArcChainDataResponse = {
  source: 'fallback',
  fetchedAt: new Date().toISOString(),
  launchDate: '2026-09-16',
  tvl: {
    currentM: 553.9,
    rank: 13,
    totalChains: 426,
    change7dPct: 0,
    change30dPct: 0,
    athM: 585.0,
    athDate: '2026-12-08',
    history: [],
  },
  stablecoins: {
    totalB: 1.94,
    usdB: 1.92,
    eurM: 18.4,
    gbpM: 0.73,
    nativeMintedPct: 100,
    change7dM: 0,
    change7dPct: 0,
    change30dM: 0,
    change30dPct: 0,
    breakdown: [],
    history: [],
  },
  dex: {
    volume24hM: 24.0,
    volume7dM: 290.6,
    volume30dM: 790.6,
    volume1yM: 2674.6,
    change7dPct: 0,
    protocolCount: 42,
    topProtocols: [],
    history: [],
  },
  fees: {
    fees24hK: 49.2,
    fees7dK: 658.3,
    fees30dK: 2818.5,
    fees1yM: 17.19,
    annualizedFeesM: 33.82,
    revenue24hK: 3.34,
    revenue7dK: 36.74,
    revenue30dK: 166.95,
    protocolCount: 103,
    topProtocols: [],
    categories: [],
    history: [],
  },
  rpc: {
    status: 'fallback',
    chainId: 5042,
    blockNumber: 0,
    avgBlockTimeSec: 0.5,
    latestBlockTxCount: 0,
    gasPriceGwei: 25,
    transferGasUsd: 0.000525,
  },
};

import type {
  ArcCategoryBreakdown,
  ArcChainDataResponse,
  ArcDexProtocol,
  ArcFeeProtocol,
  ArcRpcStatus,
  ArcStableHistoryPoint,
  ArcStablecoinBreakdown,
  ArcTvlPoint,
  ChainBalance,
  CrclCoinRatioPoint,
  IntradayPoint,
  MarketDataResponse,
  OhlcvBar,
  PeerQuote,
  RatePoint,
  RatesDataResponse,
  StablecoinAsset,
  StablecoinDataResponse,
  StockQuote,
  UsdcHistoryPoint,
} from '../src/modules/circle/types/crcl';

function sendJson(res: ServerResponse, statusCode: number, payload: unknown, maxAgeSec = 30) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, max-age=20');
  res.end(JSON.stringify(payload));
}

// ---------- Market ----------
const MARKET_TTL_MS = 30_000;
let cachedMarket: { expiresAt: number; payload: MarketDataResponse } | null = null;
let cachedMarketLite: {
  expiresAt: number;
  payload: { source: 'live' | 'fallback'; fetchedAt: string; quote: StockQuote };
} | null = null;

interface YahooChartResult {
  meta: {
    symbol: string;
    longName?: string;
    shortName?: string;
    exchangeName?: string;
    fullExchangeName?: string;
    regularMarketPrice?: number;
    regularMarketChangePercent?: number;
    regularMarketDayHigh?: number;
    regularMarketDayLow?: number;
    fiftyTwoWeekHigh?: number;
    fiftyTwoWeekLow?: number;
    regularMarketVolume?: number;
    regularMarketTime?: number;
    marketState?: string;
  };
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

async function fetchYahooChart(symbol: string, interval: string, range: string): Promise<YahooChartResult> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol,
  )}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Yahoo ${symbol} HTTP ${res.status}`);
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result || !result.meta) throw new Error(`Yahoo ${symbol} empty payload`);
  return result as YahooChartResult;
}

function parseDailyBars(chart: YahooChartResult): OhlcvBar[] {
  const ts = chart.timestamp ?? [];
  const q = chart.indicators?.quote?.[0];
  if (!q) return [];
  const opens = q.open ?? [];
  const highs = q.high ?? [];
  const lows = q.low ?? [];
  const closes = q.close ?? [];
  const vols = q.volume ?? [];
  const bars: OhlcvBar[] = [];
  for (let i = 0; i < ts.length; i++) {
    const close = closes[i];
    const open = opens[i];
    const high = highs[i];
    const low = lows[i];
    if (
      typeof close !== 'number' ||
      typeof open !== 'number' ||
      typeof high !== 'number' ||
      typeof low !== 'number' ||
      !Number.isFinite(close)
    ) {
      continue;
    }
    const d = new Date(ts[i] * 1000);
    bars.push({
      date: d.toISOString().slice(0, 10),
      timestamp: ts[i],
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume: typeof vols[i] === 'number' ? vols[i]! : 0,
    });
  }
  return bars;
}

function parseIntraday(chart: YahooChartResult): IntradayPoint[] {
  const ts = chart.timestamp ?? [];
  const closes = chart.indicators?.quote?.[0]?.close ?? [];
  const pts: IntradayPoint[] = [];
  for (let i = 0; i < ts.length; i++) {
    const c = closes[i];
    if (typeof c === 'number' && Number.isFinite(c)) {
      const d = new Date(ts[i] * 1000);
      pts.push({ time: d.toISOString().slice(11, 16), price: Number(c.toFixed(2)) });
    }
  }
  return pts;
}

function computeDailyChange(meta: YahooChartResult['meta'], bars: OhlcvBar[]) {
  const latestBar = bars[bars.length - 1];
  const prevBar = bars.length >= 2 ? bars[bars.length - 2] : undefined;
  const price = typeof meta.regularMarketPrice === 'number' ? meta.regularMarketPrice : (latestBar?.close ?? 0);
  if (typeof meta.regularMarketChangePercent === 'number') {
    const pct = meta.regularMarketChangePercent;
    const prevClose = price / (1 + pct / 100);
    return {
      price: Number(price.toFixed(2)),
      prevClose: Number(prevClose.toFixed(2)),
      change: Number((price - prevClose).toFixed(2)),
      changePct: Number(pct.toFixed(2)),
    };
  }
  const prevClose = prevBar?.close ?? price;
  const change = price - prevClose;
  const changePct = prevClose > 0 ? (change / prevClose) * 100 : 0;
  return {
    price: Number(price.toFixed(2)),
    prevClose: Number(prevClose.toFixed(2)),
    change: Number(change.toFixed(2)),
    changePct: Number(changePct.toFixed(2)),
  };
}

async function getMarketLiteData(
  force = false,
): Promise<{ source: 'live' | 'fallback'; fetchedAt: string; quote: StockQuote }> {
  const now = Date.now();
  if (!force && cachedMarket && cachedMarket.expiresAt > now) {
    return {
      source: cachedMarket.payload.source,
      fetchedAt: cachedMarket.payload.fetchedAt,
      quote: cachedMarket.payload.quote,
    };
  }
  if (!force && cachedMarketLite && cachedMarketLite.expiresAt > now) {
    return cachedMarketLite.payload;
  }
  try {
    const crcl5d = await fetchYahooChart('CRCL', '1d', '5d');
    const bars = parseDailyBars(crcl5d);
    const dc = computeDailyChange(crcl5d.meta, bars);
    const lastBar = bars[bars.length - 1];
    const quote: StockQuote = {
      symbol: 'CRCL',
      name: crcl5d.meta.longName ?? 'Circle Internet Group, Inc.',
      exchange: crcl5d.meta.fullExchangeName ?? crcl5d.meta.exchangeName ?? 'NYSE',
      price: dc.price,
      prevClose: dc.prevClose,
      change: dc.change,
      changePct: dc.changePct,
      dayHigh: Number((crcl5d.meta.regularMarketDayHigh ?? lastBar?.high ?? dc.price).toFixed(2)),
      dayLow: Number((crcl5d.meta.regularMarketDayLow ?? lastBar?.low ?? dc.price).toFixed(2)),
      fiftyTwoWeekHigh: Number(
        (crcl5d.meta.fiftyTwoWeekHigh ?? FALLBACK_MARKET.quote.fiftyTwoWeekHigh).toFixed(2),
      ),
      fiftyTwoWeekLow: Number(
        (crcl5d.meta.fiftyTwoWeekLow ?? FALLBACK_MARKET.quote.fiftyTwoWeekLow).toFixed(2),
      ),
      volume: crcl5d.meta.regularMarketVolume ?? lastBar?.volume ?? 0,
      marketState: crcl5d.meta.marketState,
      updatedAt: crcl5d.meta.regularMarketTime
        ? new Date(crcl5d.meta.regularMarketTime * 1000).toISOString()
        : new Date().toISOString(),
    };
    const payload = {
      source: 'live' as const,
      fetchedAt: new Date().toISOString(),
      quote,
    };
    cachedMarketLite = { expiresAt: now + MARKET_TTL_MS, payload };
    return payload;
  } catch {
    return {
      source: 'fallback',
      fetchedAt: new Date().toISOString(),
      quote: FALLBACK_MARKET.quote,
    };
  }
}

async function getMarketData(force = false): Promise<MarketDataResponse> {
  if (!force && cachedMarket && cachedMarket.expiresAt > Date.now()) return cachedMarket.payload;
  try {
    const peerSymbols = ['COIN', 'HOOD', 'IBKR', 'SCHW', 'V', 'PYPL'];
    const [crcl1y, crcl1d, ...peerCharts] = await Promise.all([
      fetchYahooChart('CRCL', '1d', '1y'),
      fetchYahooChart('CRCL', '5m', '1d').catch(() => null),
      ...peerSymbols.map((s) => fetchYahooChart(s, '1d', '3mo')),
    ]);
    const crclBars = parseDailyBars(crcl1y);
    if (crclBars.length < 5) throw new Error('Insufficient CRCL history bars');
    const dc = computeDailyChange(crcl1y.meta, crclBars);
    const quote: StockQuote = {
      symbol: 'CRCL',
      name: crcl1y.meta.longName ?? 'Circle Internet Group, Inc.',
      exchange: crcl1y.meta.fullExchangeName ?? crcl1y.meta.exchangeName ?? 'NYSE',
      price: dc.price,
      prevClose: dc.prevClose,
      change: dc.change,
      changePct: dc.changePct,
      dayHigh: Number((crcl1y.meta.regularMarketDayHigh ?? crclBars[crclBars.length - 1].high).toFixed(2)),
      dayLow: Number((crcl1y.meta.regularMarketDayLow ?? crclBars[crclBars.length - 1].low).toFixed(2)),
      fiftyTwoWeekHigh: Number((crcl1y.meta.fiftyTwoWeekHigh ?? Math.max(...crclBars.map((b) => b.high))).toFixed(2)),
      fiftyTwoWeekLow: Number((crcl1y.meta.fiftyTwoWeekLow ?? Math.min(...crclBars.map((b) => b.low))).toFixed(2)),
      volume: crcl1y.meta.regularMarketVolume ?? crclBars[crclBars.length - 1].volume,
      marketState: crcl1y.meta.marketState,
      updatedAt: crcl1y.meta.regularMarketTime
        ? new Date(crcl1y.meta.regularMarketTime * 1000).toISOString()
        : new Date().toISOString(),
    };
    const intraday = crcl1d ? parseIntraday(crcl1d) : [];
    let coinBars: OhlcvBar[] = [];
    const peers: PeerQuote[] = peerCharts.map((pc, idx) => {
      const sym = peerSymbols[idx];
      const bars = parseDailyBars(pc);
      if (sym === 'COIN') coinBars = bars;
      const pDc = computeDailyChange(pc.meta, bars);
      const startClose = bars[0]?.close ?? pDc.price;
      const return3mPct = startClose > 0 ? ((pDc.price - startClose) / startClose) * 100 : 0;
      const low52 = pc.meta.fiftyTwoWeekLow ?? Math.min(...bars.map((b) => b.low));
      const high52 = pc.meta.fiftyTwoWeekHigh ?? Math.max(...bars.map((b) => b.high));
      const range = Math.max(0.01, high52 - low52);
      const week52PositionPct = Math.max(0, Math.min(100, ((pDc.price - low52) / range) * 100));
      const meta = PEER_METADATA[sym];
      return {
        ...meta,
        price: pDc.price,
        changePct: pDc.changePct,
        return3mPct: Number(return3mPct.toFixed(2)),
        fiftyTwoWeekLow: Number(low52.toFixed(2)),
        fiftyTwoWeekHigh: Number(high52.toFixed(2)),
        week52PositionPct: Number(week52PositionPct.toFixed(1)),
      };
    });
    const coinMap = new Map(coinBars.map((b) => [b.date, b.close]));
    const paired = crclBars
      .slice(-70)
      .filter((b) => coinMap.has(b.date))
      .map((b) => ({ date: b.date, crcl: b.close, coin: coinMap.get(b.date)! }));
    const crclCoinRatio: CrclCoinRatioPoint[] =
      paired.length > 0
        ? paired.map((p) => ({
            date: p.date,
            crclNorm: Number(((p.crcl / paired[0].crcl) * 100).toFixed(1)),
            coinNorm: Number(((p.coin / paired[0].coin) * 100).toFixed(1)),
            ratio: Number((p.crcl / p.coin).toFixed(3)),
          }))
        : FALLBACK_MARKET.crclCoinRatio;
    const payload: MarketDataResponse = {
      source: 'live',
      fetchedAt: new Date().toISOString(),
      quote,
      history: crclBars,
      intraday,
      peers,
      crclCoinRatio,
    };
    cachedMarket = { expiresAt: Date.now() + MARKET_TTL_MS, payload };
    return payload;
  } catch {
    return { ...FALLBACK_MARKET, fetchedAt: new Date().toISOString() };
  }
}

// ---------- Rates ----------
const RATES_TTL_MS = 30 * 60_000;
let cachedRates: { expiresAt: number; payload: RatesDataResponse } | null = null;

async function fetchNyFedRate(path: string): Promise<Map<string, number>> {
  const url = `https://markets.newyorkfed.org/api/rates/${path}/last/180.json`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`NYFed ${path} HTTP ${res.status}`);
  const json = (await res.json()) as {
    refRates?: Array<{ effectiveDate?: string; percentRate?: number }>;
  };
  const map = new Map<string, number>();
  for (const row of json?.refRates ?? []) {
    if (row.effectiveDate && typeof row.percentRate === 'number' && Number.isFinite(row.percentRate)) {
      map.set(row.effectiveDate, row.percentRate);
    }
  }
  return map;
}

async function fetchYahoo3mYield(): Promise<Map<string, number>> {
  const chart = await fetchYahooChart('^IRX', '1d', '1y');
  const ts = chart.timestamp ?? [];
  const closes = chart.indicators?.quote?.[0]?.close ?? [];
  const map = new Map<string, number>();
  for (let i = 0; i < ts.length; i++) {
    const c = closes[i];
    if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
      const date = new Date(ts[i] * 1000).toISOString().slice(0, 10);
      map.set(date, Number(c.toFixed(2)));
    }
  }
  return map;
}

function summarizeSeries(map: Map<string, number>) {
  const entries = Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  if (entries.length === 0) throw new Error('Empty rate series');
  const latest = entries[entries.length - 1];
  const prev = entries[Math.max(0, entries.length - 22)];
  return {
    latest: Number(latest[1].toFixed(2)),
    date: latest[0],
    change30dBps: Math.round((latest[1] - prev[1]) * 100),
  };
}

async function getRatesData(): Promise<RatesDataResponse> {
  if (cachedRates && cachedRates.expiresAt > Date.now()) return cachedRates.payload;
  try {
    const [sofrMap, effrMap, dgs3moMap] = await Promise.all([
      fetchNyFedRate('secured/sofr'),
      fetchNyFedRate('unsecured/effr').catch(() => new Map<string, number>()),
      fetchYahoo3mYield().catch(() => new Map<string, number>()),
    ]);
    const sofr = summarizeSeries(sofrMap);
    const effr = effrMap.size > 0 ? summarizeSeries(effrMap) : FALLBACK_RATES.effr;
    const dgs3mo = dgs3moMap.size > 0 ? summarizeSeries(dgs3moMap) : FALLBACK_RATES.dgs3mo;
    const allDates = Array.from(new Set([...sofrMap.keys(), ...effrMap.keys(), ...dgs3moMap.keys()]))
      .sort((a, b) => a.localeCompare(b))
      .slice(-180);
    const history: RatePoint[] = allDates.map((date) => ({
      date,
      sofr: sofrMap.get(date) ?? null,
      effr: effrMap.get(date) ?? null,
      dgs3mo: dgs3moMap.get(date) ?? null,
    }));
    const impliedRrrPct = Number(
      Math.max(0.25, sofr.latest - DEFAULT_SOFR_TO_RRR_SPREAD_BPS / 100).toFixed(2),
    );
    const payload: RatesDataResponse = {
      source: 'live',
      fetchedAt: new Date().toISOString(),
      sofr,
      effr,
      dgs3mo,
      impliedRrrPct,
      history,
    };
    cachedRates = { expiresAt: Date.now() + RATES_TTL_MS, payload };
    return payload;
  } catch {
    return { ...FALLBACK_RATES, fetchedAt: new Date().toISOString() };
  }
}

// ---------- Stablecoins ----------
const STABLE_TTL_MS = 10 * 60_000;
let cachedStable: { expiresAt: number; payload: StablecoinDataResponse } | null = null;
let cachedStableLite: { expiresAt: number; payload: StablecoinDataResponse } | null = null;
const TRACKED_PEER_IDS = new Set(['1', '2', '5', '209', '250', '262', '120', '50']);

interface PeggedAssetRaw {
  id: string;
  name: string;
  symbol: string;
  circulating?: Record<string, number>;
  circulatingPrevWeek?: Record<string, number>;
  circulatingPrevMonth?: Record<string, number>;
  chainCirculating?: Record<string, unknown>;
}

function getPegValue(obj?: Record<string, number>): number {
  if (!obj) return 0;
  return obj.peggedUSD ?? obj.peggedEUR ?? Object.values(obj)[0] ?? 0;
}

async function getStablecoinsLiteData(): Promise<StablecoinDataResponse> {
  if (cachedStable && cachedStable.expiresAt > Date.now()) return cachedStable.payload;
  if (cachedStableLite && cachedStableLite.expiresAt > Date.now()) return cachedStableLite.payload;
  try {
    const listRes = await fetch('https://stablecoins.llama.fi/stablecoins?includePrices=false', {
      signal: AbortSignal.timeout(10000),
    });
    if (!listRes.ok) throw new Error(`DefiLlama HTTP ${listRes.status}`);
    const listJson = await listRes.json();
    const assets: PeggedAssetRaw[] = listJson?.peggedAssets ?? [];

    let totalMarketUsd = 0;
    for (const a of assets) {
      const val = getPegValue(a.circulating);
      if (Number.isFinite(val) && val > 0) totalMarketUsd += val;
    }
    const totalMarketB = totalMarketUsd / 1e9;
    const usdcAsset = assets.find((a) => String(a.id) === '2');
    const usdcUsd = getPegValue(usdcAsset?.circulating);
    const currentB = usdcUsd > 0 ? Number((usdcUsd / 1e9).toFixed(2)) : FALLBACK_STABLECOINS.usdc.currentB;

    const payload: StablecoinDataResponse = {
      ...FALLBACK_STABLECOINS,
      source: 'live',
      fetchedAt: new Date().toISOString(),
      totalMarketB: Number(totalMarketB.toFixed(2)),
      usdc: {
        ...FALLBACK_STABLECOINS.usdc,
        currentB,
        sharePct: totalMarketB > 0 ? Number(((currentB / totalMarketB) * 100).toFixed(2)) : FALLBACK_STABLECOINS.usdc.sharePct,
      },
    };
    cachedStableLite = { expiresAt: Date.now() + STABLE_TTL_MS, payload };
    return payload;
  } catch {
    return { ...FALLBACK_STABLECOINS, fetchedAt: new Date().toISOString() };
  }
}

async function getStablecoinsData(): Promise<StablecoinDataResponse> {
  if (cachedStable && cachedStable.expiresAt > Date.now()) return cachedStable.payload;
  try {
    const [listRes, usdcRes] = await Promise.all([
      fetch('https://stablecoins.llama.fi/stablecoins?includePrices=false', { signal: AbortSignal.timeout(10000) }),
      fetch('https://stablecoins.llama.fi/stablecoin/2', { signal: AbortSignal.timeout(10000) }),
    ]);
    if (!listRes.ok || !usdcRes.ok) throw new Error(`DefiLlama HTTP ${listRes.status}/${usdcRes.status}`);
    const listJson = await listRes.json();
    const usdcJson = await usdcRes.json();
    const assets: PeggedAssetRaw[] = listJson?.peggedAssets ?? [];

    let totalMarketUsd = 0;
    for (const a of assets) {
      const val = getPegValue(a.circulating);
      if (Number.isFinite(val) && val > 0) totalMarketUsd += val;
    }
    const totalMarketB = totalMarketUsd / 1e9;

    const peers: StablecoinAsset[] = assets
      .filter((a) => TRACKED_PEER_IDS.has(String(a.id)))
      .map((a) => {
        const curr = getPegValue(a.circulating);
        const prev7 = getPegValue(a.circulatingPrevWeek);
        const prev30 = getPegValue(a.circulatingPrevMonth);
        return {
          id: String(a.id),
          symbol: a.symbol,
          name: a.name,
          circulatingB: Number((curr / 1e9).toFixed(2)),
          sharePct: totalMarketUsd > 0 ? Number(((curr / totalMarketUsd) * 100).toFixed(2)) : 0,
          change7dPct: prev7 > 0 ? Number((((curr - prev7) / prev7) * 100).toFixed(2)) : 0,
          change30dPct: prev30 > 0 ? Number((((curr - prev30) / prev30) * 100).toFixed(2)) : 0,
          chainCount: Object.keys(a.chainCirculating ?? {}).length,
        };
      })
      .sort((a, b) => b.circulatingB - a.circulatingB);

    const usdcTokens: Array<{ date: number; circulating?: { peggedUSD?: number } }> = usdcJson?.tokens ?? [];
    const recentTokens = usdcTokens.slice(-366);
    const history: UsdcHistoryPoint[] = [];
    for (let i = 0; i < recentTokens.length; i++) {
      const currB = (recentTokens[i].circulating?.peggedUSD ?? 0) / 1e9;
      if (currB <= 0) continue;
      const prevB = i > 0 ? (recentTokens[i - 1].circulating?.peggedUSD ?? currB * 1e9) / 1e9 : currB;
      const d = new Date(recentTokens[i].date * 1000);
      history.push({
        date: d.toISOString().slice(0, 10),
        circulatingB: Number(currB.toFixed(3)),
        netMintB: Number((currB - prevB).toFixed(3)),
      });
    }

    const currentB = history[history.length - 1]?.circulatingB ?? FALLBACK_STABLECOINS.usdc.currentB;
    const prev7B = history[Math.max(0, history.length - 8)]?.circulatingB ?? currentB;
    const prev30B = history[Math.max(0, history.length - 31)]?.circulatingB ?? currentB;
    const now = new Date();
    const qStartStr = new Date(Date.UTC(now.getUTCFullYear(), Math.floor(now.getUTCMonth() / 3) * 3, 1))
      .toISOString()
      .slice(0, 10);
    const qtdPoints = history.filter((h) => h.date >= qStartStr);
    const qtdAvgB =
      qtdPoints.length > 0
        ? Number((qtdPoints.reduce((s, p) => s + p.circulatingB, 0) / qtdPoints.length).toFixed(2))
        : currentB;

    const rawChainBalances: Record<string, { peggedUSD?: number }> = usdcJson?.currentChainBalances ?? {};
    const chains: ChainBalance[] = Object.entries(rawChainBalances)
      .map(([chain, obj]) => ({ chain, amountB: Number(((obj?.peggedUSD ?? 0) / 1e9).toFixed(2)), sharePct: 0 }))
      .filter((c) => c.amountB > 0)
      .sort((a, b) => b.amountB - a.amountB)
      .slice(0, 10)
      .map((c) => ({ ...c, sharePct: currentB > 0 ? Number(((c.amountB / currentB) * 100).toFixed(1)) : 0 }));

    const arcEntry = Object.entries(rawChainBalances).find(([k]) => k.toLowerCase() === 'arc');
    const arcChainB = arcEntry
      ? Number(((arcEntry[1]?.peggedUSD ?? 0) / 1e9).toFixed(2))
      : FALLBACK_STABLECOINS.usdc.arcChainB;
    const eurcAsset = peers.find((p) => p.symbol === 'EURC');

    const payload: StablecoinDataResponse = {
      source: 'live',
      fetchedAt: new Date().toISOString(),
      totalMarketB: Number(totalMarketB.toFixed(2)),
      usdc: {
        currentB: Number(currentB.toFixed(2)),
        qtdAvgB,
        sharePct: totalMarketB > 0 ? Number(((currentB / totalMarketB) * 100).toFixed(2)) : FALLBACK_STABLECOINS.usdc.sharePct,
        change7dB: Number((currentB - prev7B).toFixed(2)),
        change7dPct: prev7B > 0 ? Number((((currentB - prev7B) / prev7B) * 100).toFixed(2)) : 0,
        change30dB: Number((currentB - prev30B).toFixed(2)),
        change30dPct: prev30B > 0 ? Number((((currentB - prev30B) / prev30B) * 100).toFixed(2)) : 0,
        arcChainB,
        chains,
        history,
      },
      eurcB: eurcAsset?.circulatingB ?? FALLBACK_STABLECOINS.eurcB,
      peers,
    };
    cachedStable = { expiresAt: Date.now() + STABLE_TTL_MS, payload };
    return payload;
  } catch {
    return { ...FALLBACK_STABLECOINS, fetchedAt: new Date().toISOString() };
  }
}

// ---------- Arc Chain Monitor ----------
const ARC_TTL_MS = 10 * 60 * 1000;
let cachedArc: { expiresAt: number; payload: ArcChainDataResponse } | null = null;

function roundTo(val: number, digits = 2): number {
  if (!Number.isFinite(val)) return 0;
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

function pctChange(curr: number, prev: number): number {
  if (!Number.isFinite(curr) || !Number.isFinite(prev) || prev <= 0) return 0;
  return roundTo(((curr - prev) / prev) * 100, 2);
}

async function fetchJsonSafe<T>(url: string, timeoutMs = 10_000): Promise<T> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

async function fetchArcRpcStatus(): Promise<ArcRpcStatus> {
  const rpcUrl = 'https://rpc.mainnet.arc.io';
  try {
    const batchRes = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
      body: JSON.stringify([
        { jsonrpc: '2.0', id: 1, method: 'eth_getBlockByNumber', params: ['latest', false] },
        { jsonrpc: '2.0', id: 2, method: 'eth_gasPrice', params: [] },
      ]),
      signal: AbortSignal.timeout(5000),
    });
    if (!batchRes.ok) throw new Error(`RPC HTTP ${batchRes.status}`);
    const batch = (await batchRes.json()) as Array<{
      id: number;
      result?: { number?: string; timestamp?: string; transactions?: unknown[]; baseFeePerGas?: string } | string;
    }>;
    const latestBlock = batch.find((r) => r.id === 1)?.result as
      | { number?: string; timestamp?: string; transactions?: unknown[] }
      | undefined;
    const gasPriceHex = batch.find((r) => r.id === 2)?.result as string | undefined;

    if (!latestBlock?.number || !latestBlock?.timestamp) {
      throw new Error('Malformed latest block');
    }

    const blockNumber = Number.parseInt(latestBlock.number, 16);
    const tsLatest = Number.parseInt(latestBlock.timestamp, 16);
    const latestBlockTxCount = Array.isArray(latestBlock.transactions) ? latestBlock.transactions.length : 0;
    const gasPriceWei = gasPriceHex ? Number.parseInt(gasPriceHex, 16) : 25_000_000_000;

    let avgBlockTimeSec = 0.5;
    if (blockNumber > 20) {
      try {
        const prevRes = await fetch(rpcUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 3,
            method: 'eth_getBlockByNumber',
            params: [`0x${(blockNumber - 20).toString(16)}`, false],
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (prevRes.ok) {
          const prevJson = (await prevRes.json()) as { result?: { timestamp?: string } };
          if (prevJson?.result?.timestamp) {
            const tsPrev = Number.parseInt(prevJson.result.timestamp, 16);
            const diff = tsLatest - tsPrev;
            if (diff > 0 && diff < 120) {
              avgBlockTimeSec = roundTo(diff / 20, 2);
            }
          }
        }
      } catch {
        // Keep default 0.5s estimate on secondary block fetch error
      }
    }

    const gasPriceGwei = roundTo(gasPriceWei / 1e9, 2);
    const transferGasUsd = roundTo((gasPriceWei / 1e18) * 21_000, 6);

    return {
      status: 'live',
      chainId: 5042,
      blockNumber,
      avgBlockTimeSec,
      latestBlockTxCount,
      gasPriceGwei,
      transferGasUsd,
    };
  } catch {
    return { ...FALLBACK_ARC.rpc };
  }
}

interface LlamaHistTvlItem {
  date: number;
  tvl: number;
}
interface LlamaChainItem {
  name?: string;
  tvl?: number;
}
interface LlamaStableChartItem {
  date: string | number;
  totalCirculatingUSD?: Record<string, number>;
  totalMintedUSD?: Record<string, number>;
  totalBridgedToUSD?: Record<string, number>;
}
interface LlamaOverviewProtocol {
  name?: string;
  displayName?: string;
  category?: string;
  total24h?: number | null;
  total7d?: number | null;
  total30d?: number | null;
}
interface LlamaOverviewResponse {
  total24h?: number | null;
  total7d?: number | null;
  total14dto7d?: number | null;
  total30d?: number | null;
  total1y?: number | null;
  totalDataChart?: Array<[number, number]>;
  protocols?: LlamaOverviewProtocol[];
}

export async function getArcChainData(): Promise<ArcChainDataResponse> {
  if (cachedArc && cachedArc.expiresAt > Date.now()) return cachedArc.payload;

  const [tvlHistRes, chainsRes, stablesRes, dexsRes, feesRes, revenueRes, rpcRes] =
    await Promise.allSettled([
      fetchJsonSafe<LlamaHistTvlItem[]>('https://api.llama.fi/v2/historicalChainTvl/Arc', 10_000),
      fetchJsonSafe<LlamaChainItem[]>('https://api.llama.fi/v2/chains', 10_000),
      fetchJsonSafe<LlamaStableChartItem[]>('https://stablecoins.llama.fi/stablecoincharts/Arc', 10_000),
      fetchJsonSafe<LlamaOverviewResponse>(
        'https://api.llama.fi/overview/dexs/Arc?excludeTotalDataChart=false&excludeTotalDataChartBreakdown=true',
        10_000
      ),
      fetchJsonSafe<LlamaOverviewResponse>(
        'https://api.llama.fi/overview/fees/Arc?excludeTotalDataChart=false&excludeTotalDataChartBreakdown=true',
        10_000
      ),
      fetchJsonSafe<LlamaOverviewResponse>(
        'https://api.llama.fi/overview/fees/Arc?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true&dataType=dailyRevenue',
        10_000
      ),
      fetchArcRpcStatus(),
    ]);

  let okCoreCount = 0;

  // 1. TVL & Chain Rank
  let tvlSection = { ...FALLBACK_ARC.tvl };
  if (tvlHistRes.status === 'fulfilled' && Array.isArray(tvlHistRes.value) && tvlHistRes.value.length > 0) {
    okCoreCount++;
    const raw = tvlHistRes.value.filter((p) => Number.isFinite(p.tvl) && p.tvl >= 0);
    const history: ArcTvlPoint[] = raw.slice(-180).map((p) => ({
      date: new Date(p.date * 1000).toISOString().slice(0, 10),
      tvlM: roundTo(p.tvl / 1e6, 2),
    }));
    const latest = history[history.length - 1];
    const prev7 = history[Math.max(0, history.length - 8)];
    const prev30 = history[Math.max(0, history.length - 31)];
    let athM = 0;
    let athDate = latest?.date ?? '';
    for (const p of raw) {
      const m = p.tvl / 1e6;
      if (m > athM) {
        athM = m;
        athDate = new Date(p.date * 1000).toISOString().slice(0, 10);
      }
    }
    tvlSection = {
      currentM: latest?.tvlM ?? FALLBACK_ARC.tvl.currentM,
      rank: null,
      totalChains: FALLBACK_ARC.tvl.totalChains,
      change7dPct: pctChange(latest?.tvlM ?? 0, prev7?.tvlM ?? 0),
      change30dPct: pctChange(latest?.tvlM ?? 0, prev30?.tvlM ?? 0),
      athM: roundTo(athM, 2),
      athDate,
      history,
    };
  }

  if (chainsRes.status === 'fulfilled' && Array.isArray(chainsRes.value) && chainsRes.value.length > 0) {
    const sorted = [...chainsRes.value].sort((a, b) => (b.tvl ?? 0) - (a.tvl ?? 0));
    const idx = sorted.findIndex((c) => (c.name ?? '').toLowerCase() === 'arc');
    tvlSection.totalChains = sorted.length;
    if (idx >= 0) {
      tvlSection.rank = idx + 1;
      const liveTvl = sorted[idx].tvl;
      if (typeof liveTvl === 'number' && Number.isFinite(liveTvl) && liveTvl > 0) {
        tvlSection.currentM = roundTo(liveTvl / 1e6, 2);
      }
    }
  }

  // 2. Stablecoins on Arc
  let stablesSection = { ...FALLBACK_ARC.stablecoins };
  if (stablesRes.status === 'fulfilled' && Array.isArray(stablesRes.value) && stablesRes.value.length > 0) {
    okCoreCount++;
    const history: ArcStableHistoryPoint[] = [];
    for (let i = 0; i < stablesRes.value.length; i++) {
      const item = stablesRes.value[i];
      const ts = Number(item.date);
      if (!Number.isFinite(ts) || ts <= 0) continue;
      const circ = item.totalCirculatingUSD ?? {};
      const minted = item.totalMintedUSD ?? {};
      const usdVal = circ.peggedUSD ?? 0;
      const eurVal = circ.peggedEUR ?? 0;
      const gbpVal = circ.peggedGBP ?? 0;
      const totalUsd = Object.values(circ).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
      const totalMinted = Object.values(minted).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
      if (totalUsd <= 0) continue;

      const prevTotalUsd =
        history.length > 0 ? history[history.length - 1].totalB * 1e9 : totalUsd;
      const nativePct = totalUsd > 0 ? roundTo(Math.min(100, (totalMinted / totalUsd) * 100), 1) : 100;

      history.push({
        date: new Date(ts * 1000).toISOString().slice(0, 10),
        totalB: roundTo(totalUsd / 1e9, 4),
        usdB: roundTo(usdVal / 1e9, 4),
        eurM: roundTo(eurVal / 1e6, 2),
        gbpM: roundTo(gbpVal / 1e6, 2),
        netFlowM: roundTo((totalUsd - prevTotalUsd) / 1e6, 2),
        nativePct,
      });
    }

    if (history.length > 0) {
      const latest = history[history.length - 1];
      const prev7 = history[Math.max(0, history.length - 8)];
      const prev30 = history[Math.max(0, history.length - 31)];
      const totalM = latest.totalB * 1000;
      const usdM = latest.usdB * 1000;
      const breakdown: ArcStablecoinBreakdown[] = [
        {
          symbol: 'USDC',
          label: 'USD 稳定币 (原生 USDC)',
          amountM: roundTo(usdM, 1),
          change7dPct: pctChange(latest.usdB, prev7.usdB),
          sharePct: totalM > 0 ? roundTo((usdM / totalM) * 100, 2) : 0,
        },
        {
          symbol: 'EURC',
          label: 'EUR 稳定币 (原生 EURC)',
          amountM: roundTo(latest.eurM, 2),
          change7dPct: pctChange(latest.eurM, prev7.eurM),
          sharePct: totalM > 0 ? roundTo((latest.eurM / totalM) * 100, 2) : 0,
        },
        {
          symbol: 'GBPA',
          label: 'GBP 稳定币',
          amountM: roundTo(latest.gbpM, 2),
          change7dPct: pctChange(latest.gbpM, prev7.gbpM),
          sharePct: totalM > 0 ? roundTo((latest.gbpM / totalM) * 100, 2) : 0,
        },
      ].filter((b) => b.amountM > 0);

      stablesSection = {
        totalB: roundTo(latest.totalB, 3),
        usdB: roundTo(latest.usdB, 3),
        eurM: latest.eurM,
        gbpM: latest.gbpM,
        nativeMintedPct: latest.nativePct,
        change7dM: roundTo((latest.totalB - prev7.totalB) * 1000, 1),
        change7dPct: pctChange(latest.totalB, prev7.totalB),
        change30dM: roundTo((latest.totalB - prev30.totalB) * 1000, 1),
        change30dPct: pctChange(latest.totalB, prev30.totalB),
        breakdown,
        history,
      };
    }
  }

  // 3. DEX Volume
  let dexSection = { ...FALLBACK_ARC.dex };
  if (dexsRes.status === 'fulfilled' && dexsRes.value) {
    okCoreCount++;
    const d = dexsRes.value;
    const total24h = d.total24h ?? 0;
    const total7d = d.total7d ?? 0;
    const total14dto7d = d.total14dto7d ?? 0;
    const total30d = d.total30d ?? 0;
    const total1y = d.total1y ?? 0;
    const prots = d.protocols ?? [];
    const topProtocols: ArcDexProtocol[] = prots
      .filter((p) => (p.total30d ?? 0) > 0)
      .sort((a, b) => (b.total30d ?? 0) - (a.total30d ?? 0))
      .slice(0, 8)
      .map((p) => ({
        name: p.displayName || p.name || 'Unknown',
        volume24hM: roundTo((p.total24h ?? 0) / 1e6, 2),
        volume7dM: roundTo((p.total7d ?? 0) / 1e6, 2),
        volume30dM: roundTo((p.total30d ?? 0) / 1e6, 2),
        share30dPct: total30d > 0 ? roundTo(((p.total30d ?? 0) / total30d) * 100, 1) : 0,
      }));
    const history = (d.totalDataChart ?? []).slice(-120).map(([ts, vol]) => ({
      date: new Date(ts * 1000).toISOString().slice(0, 10),
      volumeM: roundTo(vol / 1e6, 2),
    }));

    dexSection = {
      volume24hM: roundTo(total24h / 1e6, 2),
      volume7dM: roundTo(total7d / 1e6, 2),
      volume30dM: roundTo(total30d / 1e6, 2),
      volume1yM: roundTo(total1y / 1e6, 2),
      change7dPct: pctChange(total7d, total14dto7d),
      protocolCount: prots.length,
      topProtocols,
      history,
    };
  }

  // 4. Ecosystem Fees & Revenue
  let feesSection = { ...FALLBACK_ARC.fees };
  if (feesRes.status === 'fulfilled' && feesRes.value) {
    okCoreCount++;
    const f = feesRes.value;
    const rev = revenueRes.status === 'fulfilled' ? revenueRes.value : null;
    const fees30d = f.total30d ?? 0;
    const prots = f.protocols ?? [];
    const topProtocols: ArcFeeProtocol[] = prots
      .filter((p) => (p.total30d ?? 0) > 0)
      .sort((a, b) => (b.total30d ?? 0) - (a.total30d ?? 0))
      .slice(0, 10)
      .map((p) => ({
        name: p.displayName || p.name || 'Unknown',
        category: p.category || 'DeFi',
        fees24hK: roundTo((p.total24h ?? 0) / 1e3, 2),
        fees7dK: roundTo((p.total7d ?? 0) / 1e3, 2),
        fees30dK: roundTo((p.total30d ?? 0) / 1e3, 2),
        share30dPct: fees30d > 0 ? roundTo(((p.total30d ?? 0) / fees30d) * 100, 1) : 0,
      }));

    const catMap = new Map<string, { fees30d: number; count: number }>();
    for (const p of prots) {
      const f30 = p.total30d ?? 0;
      if (f30 <= 0) continue;
      const cat = p.category || 'Other';
      const entry = catMap.get(cat) ?? { fees30d: 0, count: 0 };
      entry.fees30d += f30;
      entry.count += 1;
      catMap.set(cat, entry);
    }
    const categories: ArcCategoryBreakdown[] = [...catMap.entries()]
      .sort((a, b) => b[1].fees30d - a[1].fees30d)
      .slice(0, 6)
      .map(([category, info]) => ({
        category,
        fees30dK: roundTo(info.fees30d / 1e3, 1),
        sharePct: fees30d > 0 ? roundTo((info.fees30d / fees30d) * 100, 1) : 0,
        protocolCount: info.count,
      }));

    const history = (f.totalDataChart ?? []).slice(-120).map(([ts, val]) => ({
      date: new Date(ts * 1000).toISOString().slice(0, 10),
      feesK: roundTo(val / 1e3, 2),
    }));

    feesSection = {
      fees24hK: roundTo((f.total24h ?? 0) / 1e3, 2),
      fees7dK: roundTo((f.total7d ?? 0) / 1e3, 2),
      fees30dK: roundTo(fees30d / 1e3, 2),
      fees1yM: roundTo((f.total1y ?? 0) / 1e6, 2),
      annualizedFeesM: roundTo((fees30d / 1e6) * 12, 2),
      revenue24hK: roundTo((rev?.total24h ?? 0) / 1e3, 2),
      revenue7dK: roundTo((rev?.total7d ?? 0) / 1e3, 2),
      revenue30dK: roundTo((rev?.total30d ?? 0) / 1e3, 2),
      protocolCount: prots.length,
      topProtocols,
      categories,
      history,
    };
  }

  const rpcSection: ArcRpcStatus =
    rpcRes.status === 'fulfilled' ? rpcRes.value : { ...FALLBACK_ARC.rpc };

  if (okCoreCount < 2) {
    return { ...FALLBACK_ARC, fetchedAt: new Date().toISOString(), rpc: rpcSection };
  }

  const payload: ArcChainDataResponse = {
    source: 'live',
    fetchedAt: new Date().toISOString(),
    launchDate: '2026-09-16',
    tvl: tvlSection,
    stablecoins: stablesSection,
    dex: dexSection,
    fees: feesSection,
    rpc: rpcSection,
  };
  cachedArc = { expiresAt: Date.now() + ARC_TTL_MS, payload };
  return payload;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const endpoint =
    url.searchParams.get('endpoint') ||
    url.pathname.replace(/^\/api\/circle\/?/, '').split('/')[0] ||
    'market';

  if (endpoint === 'market') {
    const isLite = url.searchParams.get('lite') === '1';
    const force = url.searchParams.get('force') === '1';
    return sendJson(res, 200, isLite ? await getMarketLiteData(force) : await getMarketData(force), 30);
  }
  if (endpoint === 'rates') {
    return sendJson(res, 200, await getRatesData(), 1800);
  }
  if (endpoint === 'stablecoins') {
    const isLite = url.searchParams.get('lite') === '1';
    return sendJson(res, 200, isLite ? await getStablecoinsLiteData() : await getStablecoinsData(), 600);
  }
  if (endpoint === 'arc') {
    return sendJson(res, 200, await getArcChainData(), 600);
  }
  return sendJson(res, 404, { error: `Unknown circle endpoint: ${endpoint}` }, 0);
}
