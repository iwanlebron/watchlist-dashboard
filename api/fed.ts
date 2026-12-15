import type { IncomingMessage, ServerResponse } from 'node:http';
import { requireAuth } from '../server/auth.mjs';

export type FedCycleDirection = 'hiking' | 'cutting';
export type FedCycleRegime = 'hiking' | 'hiking_pause' | 'cutting' | 'cutting_pause';

export interface FomcDecisionStep {
  date: string;
  lower: number;
  upper: number;
  mid: number;
  effr: number;
  changeBps: number; // 0 for initial baseline, >0 hike, <0 cut
  direction: 'baseline' | 'hike' | 'cut';
}

export interface FedCyclePhase {
  direction: FedCycleDirection;
  label: '加息周期' | '降息周期';
  startDate: string;
  lastMoveDate: string;
  moveCount: number;
  totalBps: number;
  fromRange: [number, number];
  toRange: [number, number];
}

export interface SpyWeeklyPoint {
  date: string;
  close: number;
}

export interface FedRateApiResponse {
  fetchedAt: string;
  live: boolean;
  source: string;
  effectiveDate: string;
  targetLower: number;
  targetUpper: number;
  targetMid: number;
  targetRangeText: string;
  effr: number;
  sofr: number | null;
  sofrDate: string | null;
  // Cycle verdict
  cycleDirection: FedCycleDirection;
  cycleRegime: FedCycleRegime;
  cycleLabel: string;
  cycleShortLabel: '加息周期' | '降息周期';
  isPaused: boolean;
  daysSinceLastMove: number;
  // Current active cycle stats
  currentCycle: FedCyclePhase;
  previousCycle: FedCyclePhase | null;
  lastDecision: {
    date: string;
    changeBps: number;
    direction: 'hike' | 'cut';
    prevRangeText: string;
    newRangeText: string;
  };
  // Multi-year reference anchors (since 2022)
  peakRateUpper: number;
  peakRangeText: string;
  peakDate: string;
  vsPeakBps: number;
  recentTroughUpper: number;
  recentTroughRangeText: string;
  recentTroughDate: string;
  vsTroughBps: number;
  // Market forward pricing
  impliedFedFunds30d: number | null;
  impliedSpreadBps: number | null;
  us2yYield: number | null;
  us2ySpreadBps: number | null;
  marketExpectationLabel: string;
  marketExpectationTone: 'rose' | 'emerald' | 'amber';
  // Historical steps & phases since 2022 for timeline chart
  steps: FomcDecisionStep[];
  phases: FedCyclePhase[];
  // SPY weekly series since 2022 for overlay comparison
  spyLatest: number | null;
  spySince2022Pct: number | null;
  spySeries: SpyWeeklyPoint[];
}

interface SeedRegime {
  date: string;
  lower: number;
  upper: number;
  effr: number;
}

// Immutable historical FOMC effective target-range regime changes (2022-01 through 2025-12, NY Fed official series)
const HISTORICAL_SEED_REGIMES: SeedRegime[] = [
  { date: '2022-01-03', lower: 0.0, upper: 0.25, effr: 0.08 },
  { date: '2022-03-17', lower: 0.25, upper: 0.5, effr: 0.33 },
  { date: '2022-05-05', lower: 0.75, upper: 1.0, effr: 0.83 },
  { date: '2022-06-16', lower: 1.5, upper: 1.75, effr: 1.58 },
  { date: '2022-07-28', lower: 2.25, upper: 2.5, effr: 2.33 },
  { date: '2022-09-22', lower: 3.0, upper: 3.25, effr: 3.08 },
  { date: '2022-11-03', lower: 3.75, upper: 4.0, effr: 3.83 },
  { date: '2022-12-15', lower: 4.25, upper: 4.5, effr: 4.33 },
  { date: '2023-02-02', lower: 4.5, upper: 4.75, effr: 4.58 },
  { date: '2023-03-23', lower: 4.75, upper: 5.0, effr: 4.83 },
  { date: '2023-05-04', lower: 5.0, upper: 5.25, effr: 5.08 },
  { date: '2023-07-27', lower: 5.25, upper: 5.5, effr: 5.33 },
  { date: '2024-09-19', lower: 4.75, upper: 5.0, effr: 4.83 },
  { date: '2024-11-08', lower: 4.5, upper: 4.75, effr: 4.58 },
  { date: '2024-12-19', lower: 4.25, upper: 4.5, effr: 4.33 },
  { date: '2025-09-18', lower: 4.0, upper: 4.25, effr: 4.08 },
  { date: '2025-10-30', lower: 3.75, upper: 4.0, effr: 3.87 },
  { date: '2025-12-11', lower: 3.5, upper: 3.75, effr: 3.64 },
];

// Fallback post-2025 regimes used only if NY Fed API is unreachable
const FALLBACK_RECENT_REGIMES: SeedRegime[] = [
  { date: '2026-09-17', lower: 3.75, upper: 4.0, effr: 3.88 },
  { date: '2026-12-10', lower: 4.0, upper: 4.25, effr: 4.14 },
];

const CACHE_TTL_MS = 15 * 60_000;
let cached: { expiresAt: number; payload: FedRateApiResponse } | null = null;

function formatRange(lower: number, upper: number): string {
  return `${lower.toFixed(2)}%–${upper.toFixed(2)}%`;
}

function diffDays(laterIsoDate: string, earlierIsoDate: string): number {
  const t1 = Date.parse(`${laterIsoDate}T00:00:00Z`);
  const t0 = Date.parse(`${earlierIsoDate}T00:00:00Z`);
  if (!Number.isFinite(t1) || !Number.isFinite(t0)) return 0;
  return Math.max(0, Math.round((t1 - t0) / 86_400_000));
}

interface NyFedRow {
  effectiveDate?: string;
  percentRate?: number;
  targetRateFrom?: number;
  targetRateTo?: number;
}

async function fetchNyFedEffrSince2026(): Promise<NyFedRow[]> {
  const url = 'https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=2026-01-01';
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`NYFed EFFR HTTP ${res.status}`);
  const json = (await res.json()) as { refRates?: NyFedRow[] };
  const rows = (json?.refRates ?? []).filter(
    (r) =>
      typeof r.effectiveDate === 'string' &&
      typeof r.percentRate === 'number' &&
      Number.isFinite(r.percentRate) &&
      typeof r.targetRateFrom === 'number' &&
      Number.isFinite(r.targetRateFrom) &&
      typeof r.targetRateTo === 'number' &&
      Number.isFinite(r.targetRateTo),
  );
  rows.sort((a, b) => a.effectiveDate!.localeCompare(b.effectiveDate!));
  if (rows.length === 0) throw new Error('NYFed EFFR empty rows');
  return rows;
}

async function fetchNyFedLatestSofr(): Promise<{ rate: number; date: string } | null> {
  try {
    const res = await fetch('https://markets.newyorkfed.org/api/rates/secured/sofr/last/3.json', {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { refRates?: Array<{ effectiveDate?: string; percentRate?: number }> };
    const row = json?.refRates?.[0];
    if (row?.effectiveDate && typeof row.percentRate === 'number' && Number.isFinite(row.percentRate)) {
      return { rate: Number(row.percentRate.toFixed(2)), date: row.effectiveDate };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchYahooLastPrice(symbol: string): Promise<number | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol,
    )}?interval=1d&range=5d`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number };
          indicators?: { quote?: Array<{ close?: Array<number | null> }> };
        }>;
      };
    };
    const result = json?.chart?.result?.[0];
    const metaPrice = result?.meta?.regularMarketPrice;
    if (typeof metaPrice === 'number' && Number.isFinite(metaPrice) && metaPrice > 0) {
      return metaPrice;
    }
    const closes = (result?.indicators?.quote?.[0]?.close ?? []).filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0,
    );
    return closes.length > 0 ? closes[closes.length - 1] : null;
  } catch {
    return null;
  }
}

async function fetchYahooWeeklySeries(symbol: string, startDate = '2022-01-01'): Promise<SpyWeeklyPoint[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol,
    )}?interval=1wk&range=5y`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number; regularMarketTime?: number };
          timestamp?: number[];
          indicators?: { quote?: Array<{ close?: Array<number | null> }> };
        }>;
      };
    };
    const result = json?.chart?.result?.[0];
    const ts = result?.timestamp ?? [];
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const pts: SpyWeeklyPoint[] = [];
    for (let i = 0; i < ts.length; i++) {
      const c = closes[i];
      if (typeof c !== 'number' || !Number.isFinite(c) || c <= 0) continue;
      const date = new Date(ts[i] * 1000).toISOString().slice(0, 10);
      if (date < startDate) continue;
      const close = Number(c.toFixed(2));
      if (pts.length > 0 && pts[pts.length - 1].date === date) {
        pts[pts.length - 1].close = close;
      } else {
        pts.push({ date, close });
      }
    }
    const metaPrice = result?.meta?.regularMarketPrice;
    const metaTime = result?.meta?.regularMarketTime;
    if (
      typeof metaPrice === 'number' &&
      Number.isFinite(metaPrice) &&
      metaPrice > 0 &&
      pts.length > 0
    ) {
      const metaDate =
        typeof metaTime === 'number' && metaTime > 0
          ? new Date(metaTime * 1000).toISOString().slice(0, 10)
          : pts[pts.length - 1].date;
      const rounded = Number(metaPrice.toFixed(2));
      if (metaDate > pts[pts.length - 1].date) {
        pts.push({ date: metaDate, close: rounded });
      } else if (metaDate === pts[pts.length - 1].date) {
        pts[pts.length - 1].close = rounded;
      }
    }
    return pts;
  } catch {
    return [];
  }
}

function buildFedPayload(
  regimes: SeedRegime[],
  latestEffr: number,
  effectiveDate: string,
  live: boolean,
  sofrData: { rate: number; date: string } | null,
  zqPrice: number | null,
  us2yRaw: number | null,
  spySeries: SpyWeeklyPoint[],
): FedRateApiResponse {
  const steps: FomcDecisionStep[] = regimes.map((r, idx) => {
    const mid = Number(((r.lower + r.upper) / 2).toFixed(3));
    if (idx === 0) {
      return {
        date: r.date,
        lower: r.lower,
        upper: r.upper,
        mid,
        effr: r.effr,
        changeBps: 0,
        direction: 'baseline',
      };
    }
    const prev = regimes[idx - 1];
    const changeBps = Math.round((r.upper - prev.upper) * 100);
    return {
      date: r.date,
      lower: r.lower,
      upper: r.upper,
      mid,
      effr: r.effr,
      changeBps,
      direction: changeBps >= 0 ? 'hike' : 'cut',
    };
  });

  // Group consecutive directional moves into PolicyCyclePhases
  const phases: FedCyclePhase[] = [];
  for (let i = 1; i < steps.length; i++) {
    const step = steps[i];
    const prevStep = steps[i - 1];
    const dir: FedCycleDirection = step.direction === 'hike' ? 'hiking' : 'cutting';
    const lastPhase = phases[phases.length - 1];
    if (lastPhase && lastPhase.direction === dir) {
      lastPhase.lastMoveDate = step.date;
      lastPhase.moveCount += 1;
      lastPhase.totalBps += step.changeBps;
      lastPhase.toRange = [step.lower, step.upper];
    } else {
      phases.push({
        direction: dir,
        label: dir === 'hiking' ? '加息周期' : '降息周期',
        startDate: step.date,
        lastMoveDate: step.date,
        moveCount: 1,
        totalBps: step.changeBps,
        fromRange: [prevStep.lower, prevStep.upper],
        toRange: [step.lower, step.upper],
      });
    }
  }

  const latestStep = steps[steps.length - 1];
  const prevStep = steps.length >= 2 ? steps[steps.length - 2] : latestStep;
  const currentCycle = phases[phases.length - 1];
  const previousCycle = phases.length >= 2 ? phases[phases.length - 2] : null;

  const daysSinceLastMove = diffDays(effectiveDate, latestStep.date);
  // Pause threshold: >180 days (~4 consecutive FOMC meetings without a rate move)
  const isPaused = daysSinceLastMove > 180;
  const cycleDirection = currentCycle.direction;
  const cycleShortLabel: '加息周期' | '降息周期' =
    cycleDirection === 'hiking' ? '加息周期' : '降息周期';
  const cycleRegime: FedCycleRegime =
    cycleDirection === 'hiking'
      ? isPaused
        ? 'hiking_pause'
        : 'hiking'
      : isPaused
        ? 'cutting_pause'
        : 'cutting';
  const cycleLabel =
    cycleRegime === 'hiking'
      ? '加息周期'
      : cycleRegime === 'hiking_pause'
        ? '加息周期 · 高位维持'
        : cycleRegime === 'cutting'
          ? '降息周期'
          : '降息周期 · 暂停观望';

  // Peak & recent trough across the 2022+ timeline
  let peakStep = steps[0];
  for (const s of steps) {
    if (s.upper >= peakStep.upper) peakStep = s;
  }
  const peakIdx = steps.lastIndexOf(peakStep);
  let troughStep = peakStep;
  for (let i = peakIdx; i < steps.length; i++) {
    if (steps[i].upper <= troughStep.upper) troughStep = steps[i];
  }

  const targetLower = latestStep.lower;
  const targetUpper = latestStep.upper;
  const targetMid = Number(((targetLower + targetUpper) / 2).toFixed(3));

  const impliedFedFunds30d =
    zqPrice !== null && zqPrice > 80 && zqPrice <= 100.5
      ? Number(Math.max(0, 100 - zqPrice).toFixed(2))
      : null;
  const impliedSpreadBps =
    impliedFedFunds30d !== null ? Math.round((impliedFedFunds30d - targetMid) * 100) : null;

  const us2yYield = us2yRaw !== null ? Number(us2yRaw.toFixed(2)) : null;
  const us2ySpreadBps = us2yYield !== null ? Math.round((us2yYield - targetMid) * 100) : null;

  // Market expectation signal: combine 30D Fed Funds futures spread and 2Y Treasury spread
  const refSpreadBps = impliedSpreadBps ?? us2ySpreadBps ?? 0;
  let marketExpectationLabel = '市场预期近期按兵不动';
  let marketExpectationTone: 'rose' | 'emerald' | 'amber' = 'amber';
  if (refSpreadBps >= 15 || (us2ySpreadBps !== null && us2ySpreadBps >= 35 && refSpreadBps >= 5)) {
    marketExpectationLabel = '期货计价偏鹰 · 仍有加息预期';
    marketExpectationTone = 'rose';
  } else if (refSpreadBps <= -15 || (us2ySpreadBps !== null && us2ySpreadBps <= -35 && refSpreadBps <= -5)) {
    marketExpectationLabel = '期货计价偏鸽 · 隐含降息预期';
    marketExpectationTone = 'emerald';
  }

  const spyFirst = spySeries.length > 0 ? spySeries[0].close : null;
  const spyLatest = spySeries.length > 0 ? spySeries[spySeries.length - 1].close : null;
  const spySince2022Pct =
    spyFirst !== null && spyLatest !== null && spyFirst > 0
      ? Number((((spyLatest - spyFirst) / spyFirst) * 100).toFixed(1))
      : null;

  return {
    fetchedAt: new Date().toISOString(),
    live,
    source: 'Federal Reserve Bank of New York (EFFR / FOMC)',
    effectiveDate,
    targetLower,
    targetUpper,
    targetMid,
    targetRangeText: formatRange(targetLower, targetUpper),
    effr: Number(latestEffr.toFixed(2)),
    sofr: sofrData?.rate ?? null,
    sofrDate: sofrData?.date ?? null,
    cycleDirection,
    cycleRegime,
    cycleLabel,
    cycleShortLabel,
    isPaused,
    daysSinceLastMove,
    currentCycle,
    previousCycle,
    lastDecision: {
      date: latestStep.date,
      changeBps: latestStep.changeBps,
      direction: latestStep.direction === 'cut' ? 'cut' : 'hike',
      prevRangeText: formatRange(prevStep.lower, prevStep.upper),
      newRangeText: formatRange(latestStep.lower, latestStep.upper),
    },
    peakRateUpper: peakStep.upper,
    peakRangeText: formatRange(peakStep.lower, peakStep.upper),
    peakDate: peakStep.date,
    vsPeakBps: Math.round((targetUpper - peakStep.upper) * 100),
    recentTroughUpper: troughStep.upper,
    recentTroughRangeText: formatRange(troughStep.lower, troughStep.upper),
    recentTroughDate: troughStep.date,
    vsTroughBps: Math.round((targetUpper - troughStep.upper) * 100),
    impliedFedFunds30d,
    impliedSpreadBps,
    us2yYield,
    us2ySpreadBps,
    marketExpectationLabel,
    marketExpectationTone,
    steps,
    phases,
    spyLatest,
    spySince2022Pct,
    spySeries,
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!requireAuth(req, res)) return;
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  const force = url.searchParams.get('force') === '1';

  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (!force && cached && cached.expiresAt > Date.now()) {
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.statusCode = 200;
    res.end(JSON.stringify(cached.payload));
    return;
  }

  const [nyFedResult, sofrData, zqPrice, us2yRaw, spySeries] = await Promise.all([
    fetchNyFedEffrSince2026().catch(() => null),
    fetchNyFedLatestSofr(),
    fetchYahooLastPrice('ZQ=F'),
    fetchYahooLastPrice('2YY=F'),
    fetchYahooWeeklySeries('SPY', '2022-01-01'),
  ]);

  const regimes: SeedRegime[] = [...HISTORICAL_SEED_REGIMES];
  let live = false;
  let latestEffr = FALLBACK_RECENT_REGIMES[FALLBACK_RECENT_REGIMES.length - 1].effr;
  let effectiveDate = FALLBACK_RECENT_REGIMES[FALLBACK_RECENT_REGIMES.length - 1].date;

  if (nyFedResult && nyFedResult.length > 0) {
    live = true;
    for (const row of nyFedResult) {
      const lower = Number(row.targetRateFrom!.toFixed(2));
      const upper = Number(row.targetRateTo!.toFixed(2));
      const effr = Number(row.percentRate!.toFixed(2));
      const prev = regimes[regimes.length - 1];
      if (Math.abs(prev.lower - lower) > 0.001 || Math.abs(prev.upper - upper) > 0.001) {
        regimes.push({
          date: row.effectiveDate!,
          lower,
          upper,
          effr,
        });
      }
    }
    const lastRow = nyFedResult[nyFedResult.length - 1];
    latestEffr = Number(lastRow.percentRate!.toFixed(2));
    effectiveDate = lastRow.effectiveDate!;
    // Keep latest regime's current EFFR up-to-date
    regimes[regimes.length - 1] = {
      ...regimes[regimes.length - 1],
      effr: latestEffr,
    };
  } else {
    regimes.push(...FALLBACK_RECENT_REGIMES);
  }

  const payload = buildFedPayload(
    regimes,
    latestEffr,
    effectiveDate,
    live,
    sofrData,
    zqPrice,
    us2yRaw,
    spySeries,
  );

  if (live) {
    cached = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
  }

  res.setHeader('Cache-Control', force ? 'private, no-store' : 'private, max-age=60');
  res.statusCode = 200;
  res.end(JSON.stringify(payload));
}
