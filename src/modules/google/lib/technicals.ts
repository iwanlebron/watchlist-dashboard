import type { CandlePoint } from '../types/dashboard';

export interface TechnicalSummary {
  latestPrice: number;
  ma50: number | null;
  ma200: number | null;
  wma50: number | null;
  ma50DeviationPct: number | null;
  ma200DeviationPct: number | null;
  wma50DeviationPct: number | null;
  dailyRsi14: number | null;
  weeklyRsi14: number | null;
  bollingerUpper: number | null;
  bollingerMiddle: number | null;
  bollingerLower: number | null;
  bollingerPctB: number | null;
  high52W: number | null;
  low52W: number | null;
  drawdown52WPct: number | null;
}

export interface EnrichedCandle extends CandlePoint {
  ma50: number | null;
  ma200: number | null;
  pe18: number | null;
  pe22: number | null;
  pe26: number | null;
  pe30: number | null;
}

/**
 * Simple Moving Average over the entire series. Returns null for indices < period - 1.
 */
export function computeSMASeries(values: number[], period: number): Array<number | null> {
  const result: Array<number | null> = new Array(values.length).fill(null);
  if (period <= 0 || values.length < period) return result;

  let runningSum = 0;
  for (let i = 0; i < values.length; i += 1) {
    runningSum += values[i];
    if (i >= period) {
      runningSum -= values[i - period];
    }
    if (i >= period - 1) {
      result[i] = runningSum / period;
    }
  }
  return result;
}

export function computeLatestSMA(values: number[], period: number): number | null {
  if (period <= 0 || values.length < period) return null;
  let sum = 0;
  for (let i = values.length - period; i < values.length; i += 1) {
    sum += values[i];
  }
  return sum / period;
}

/**
 * Aggregate daily candles into weekly closing prices (ISO week bucket).
 */
export function aggregateWeeklyCloses(candles: CandlePoint[]): number[] {
  if (candles.length === 0) return [];
  const weekly: number[] = [];
  let currentBucket = '';
  let lastClose = candles[0].close;

  for (const candle of candles) {
    const d = new Date(candle.timestamp * 1000);
    // Calculate Monday-based week identifier
    const utcDay = (d.getUTCDay() + 6) % 7;
    const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - utcDay));
    const bucket = monday.toISOString().slice(0, 10);

    if (bucket !== currentBucket) {
      if (currentBucket !== '') {
        weekly.push(lastClose);
      }
      currentBucket = bucket;
    }
    lastClose = candle.close;
  }
  if (currentBucket !== '') {
    weekly.push(lastClose);
  }
  return weekly;
}

/**
 * Wilder's smoothed RSI(14).
 */
export function computeRSI(values: number[], period = 14): number | null {
  if (values.length <= period) return null;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += -diff;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  for (let i = period + 1; i < values.length; i += 1) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function computeBollinger(
  values: number[],
  period = 20,
  multiplier = 2,
): {
  upper: number | null;
  middle: number | null;
  lower: number | null;
  pctB: number | null;
} {
  if (values.length < period) {
    return { upper: null, middle: null, lower: null, pctB: null };
  }
  const slice = values.slice(values.length - period);
  const middle = slice.reduce((acc, v) => acc + v, 0) / period;
  const variance = slice.reduce((acc, v) => acc + (v - middle) ** 2, 0) / period;
  const stdDev = Math.sqrt(variance);
  const upper = middle + multiplier * stdDev;
  const lower = middle - multiplier * stdDev;
  const latest = slice[slice.length - 1];
  const pctB = upper !== lower ? (latest - lower) / (upper - lower) : 0.5;
  return { upper, middle, lower, pctB };
}

export function computeDrawdown(
  candles: CandlePoint[],
  lookbackDays = 252,
  livePriceOverride?: number,
): {
  high52W: number | null;
  low52W: number | null;
  drawdown52WPct: number | null;
} {
  if (candles.length === 0) {
    return { high52W: null, low52W: null, drawdown52WPct: null };
  }
  const slice = candles.slice(Math.max(0, candles.length - lookbackDays));
  let high52W = -Infinity;
  let low52W = Infinity;
  for (const c of slice) {
    const hi = Number.isFinite(c.high) ? c.high : c.close;
    const lo = Number.isFinite(c.low) ? c.low : c.close;
    if (hi > high52W) high52W = hi;
    if (lo < low52W) low52W = lo;
  }
  const latest = livePriceOverride ?? candles[candles.length - 1].close;
  if (latest > high52W) high52W = latest;
  if (latest < low52W) low52W = latest;
  const drawdown52WPct = high52W > 0 ? ((latest - high52W) / high52W) * 100 : null;
  return { high52W, low52W, drawdown52WPct };
}

export function computeTechnicalSummary(
  candles: CandlePoint[],
  livePrice?: number,
  fallback52W?: { high?: number; low?: number },
): TechnicalSummary {
  const closes = candles.map((c) => c.close);
  if (closes.length === 0) {
    const p = livePrice ?? 0;
    const hi = fallback52W?.high ?? null;
    const lo = fallback52W?.low ?? null;
    return {
      latestPrice: p,
      ma50: null,
      ma200: null,
      wma50: null,
      ma50DeviationPct: null,
      ma200DeviationPct: null,
      wma50DeviationPct: null,
      dailyRsi14: null,
      weeklyRsi14: null,
      bollingerUpper: null,
      bollingerMiddle: null,
      bollingerLower: null,
      bollingerPctB: null,
      high52W: hi,
      low52W: lo,
      drawdown52WPct: hi && hi > 0 ? ((p - hi) / hi) * 100 : null,
    };
  }

  // Replace or append live price on a shallow copy so indicators stay current
  const series = [...closes];
  if (typeof livePrice === 'number' && Number.isFinite(livePrice) && livePrice > 0) {
    series[series.length - 1] = livePrice;
  }
  const latestPrice = series[series.length - 1];

  const ma50 = computeLatestSMA(series, 50);
  const ma200 = computeLatestSMA(series, 200);
  const weeklyCloses = aggregateWeeklyCloses(candles);
  if (weeklyCloses.length > 0 && typeof livePrice === 'number' && livePrice > 0) {
    weeklyCloses[weeklyCloses.length - 1] = livePrice;
  }
  const wma50 = computeLatestSMA(weeklyCloses, 50);

  const dailyRsi14 = computeRSI(series, 14);
  const weeklyRsi14 = computeRSI(weeklyCloses, 14);
  const bollinger = computeBollinger(series, 20, 2);
  const dd = computeDrawdown(candles, 252, latestPrice);

  const high52W =
    dd.high52W !== null
      ? Math.max(dd.high52W, fallback52W?.high ?? dd.high52W)
      : fallback52W?.high ?? null;
  const low52W =
    dd.low52W !== null
      ? Math.min(dd.low52W, fallback52W?.low ?? dd.low52W)
      : fallback52W?.low ?? null;
  const drawdown52WPct = high52W && high52W > 0 ? ((latestPrice - high52W) / high52W) * 100 : null;

  return {
    latestPrice,
    ma50,
    ma200,
    wma50,
    ma50DeviationPct: ma50 ? ((latestPrice - ma50) / ma50) * 100 : null,
    ma200DeviationPct: ma200 ? ((latestPrice - ma200) / ma200) * 100 : null,
    wma50DeviationPct: wma50 ? ((latestPrice - wma50) / wma50) * 100 : null,
    dailyRsi14,
    weeklyRsi14,
    bollingerUpper: bollinger.upper,
    bollingerMiddle: bollinger.middle,
    bollingerLower: bollinger.lower,
    bollingerPctB: bollinger.pctB,
    high52W,
    low52W,
    drawdown52WPct,
  };
}

/**
 * Interpolate annual core EPS across calendar dates for smooth historical P/E channel bands.
 */
function interpolateCoreEpsForDate(
  dateStr: string,
  epsAnchors: Record<string, number>,
): number | null {
  const yearNum = Number.parseInt(dateStr.slice(0, 4), 10);
  const monthNum = Number.parseInt(dateStr.slice(5, 7), 10);
  if (!Number.isFinite(yearNum) || !Number.isFinite(monthNum)) return null;

  const years = Object.keys(epsAnchors)
    .map((y) => Number.parseInt(y, 10))
    .filter((y) => Number.isFinite(y))
    .sort((a, b) => a - b);
  if (years.length === 0) return null;

  const fracYear = yearNum + (monthNum - 1) / 12;
  if (fracYear <= years[0]) return epsAnchors[String(years[0])];
  if (fracYear >= years[years.length - 1]) return epsAnchors[String(years[years.length - 1])];

  for (let i = 0; i < years.length - 1; i += 1) {
    const y0 = years[i];
    const y1 = years[i + 1];
    if (fracYear >= y0 && fracYear <= y1) {
      const t = (fracYear - y0) / (y1 - y0);
      const e0 = epsAnchors[String(y0)];
      const e1 = epsAnchors[String(y1)];
      return e0 + (e1 - e0) * t;
    }
  }
  return null;
}

export function enrichCandlesWithValuationBands(
  candles: CandlePoint[],
  epsAnchors: Record<string, number>,
): EnrichedCandle[] {
  const closes = candles.map((c) => c.close);
  const ma50Series = computeSMASeries(closes, 50);
  const ma200Series = computeSMASeries(closes, 200);

  return candles.map((candle, idx) => {
    const eps = candle.date.length >= 7 ? interpolateCoreEpsForDate(candle.date, epsAnchors) : null;
    return {
      ...candle,
      ma50: ma50Series[idx] !== null ? Number(ma50Series[idx]!.toFixed(2)) : null,
      ma200: ma200Series[idx] !== null ? Number(ma200Series[idx]!.toFixed(2)) : null,
      pe18: eps !== null ? Number((eps * 18).toFixed(2)) : null,
      pe22: eps !== null ? Number((eps * 22).toFixed(2)) : null,
      pe26: eps !== null ? Number((eps * 26).toFixed(2)) : null,
      pe30: eps !== null ? Number((eps * 30).toFixed(2)) : null,
    };
  });
}
