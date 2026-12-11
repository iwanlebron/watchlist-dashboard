// 免费公开数据源抓取引擎：FRED + Nasdaq-100 API + Yahoo Finance
import fs from "node:fs/promises";
import https from "node:https";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildAlignedCharts,
  computeEqualHarmonicPE,
  computeHarmonicWeightedPE,
  computeImpliedGrowthAndPeg,
  computeMedian,
  computePeDistribution,
  computeSeriesStats,
  evaluateSignals,
  round,
  toFinite,
} from "./metrics.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = __dirname;
export const BUNDLED_SNAPSHOT_PATH = path.join(DATA_DIR, "snapshot.json");
export const SNAPSHOT_PATH = process.env.VERCEL ? "/tmp/ndx-snapshot.json" : BUNDLED_SNAPSHOT_PATH;
export const CACHE_TTL_MS = 15 * 60 * 1000;

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const YAHOO_UA = "Mozilla/5.0";

function parseMarketCap(str) {
  if (typeof str === "number") return Number.isFinite(str) ? str : null;
  if (typeof str !== "string") return null;
  const cleaned = str.replace(/[$,\s]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parsePrice(str) {
  if (typeof str === "number") return Number.isFinite(str) ? str : null;
  if (typeof str !== "string") return null;
  const n = Number(str.replace(/[$,%\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function toYahooSymbol(sym) {
  return sym.replace(/\./g, "-");
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function httpsGetText(url, timeoutMs = 12000, redirectsLeft = 3) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        family: 4,
        headers: { "User-Agent": "curl/8.7.1", Accept: "*/*" },
      },
      (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          resolve(httpsGetText(nextUrl, timeoutMs, redirectsLeft - 1));
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`HTTP ${status}`));
          return;
        }
        res.setEncoding("utf-8");
        let body = "";
        res.on("data", (chunk) => {
          body += chunk;
        });
        res.on("end", () => resolve(body));
      }
    );
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Timeout after ${timeoutMs}ms`));
    });
    req.on("error", reject);
  });
}

async function fetchFredSeries(seriesId) {
  const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`;
  let csv = null;
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      csv = await httpsGetText(url, 12000);
      break;
    } catch (err) {
      lastErr = err;
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 500));
  }
  if (typeof csv !== "string" || !csv.trim()) {
    throw lastErr || new Error(`FRED ${seriesId} 请求失败`);
  }
  const lines = csv.trim().split(/\r?\n/);
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 5);
  cutoff.setDate(cutoff.getDate() - 15);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const series = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const comma = line.indexOf(",");
    if (comma === -1) continue;
    const date = line.slice(0, comma).trim();
    const rawVal = line.slice(comma + 1).trim();
    if (!rawVal || rawVal === ".") continue;
    const value = Number(rawVal);
    if (!Number.isFinite(value)) continue;
    if (date >= cutoffStr) {
      series.push({ date, value });
    }
  }
  return series;
}

async function fetchNasdaqConstituents() {
  const url = "https://api.nasdaq.com/api/quote/list-type/nasdaq100";
  const res = await fetchWithTimeout(
    url,
    {
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "application/json, text/plain, */*",
      },
    },
    15000
  );
  if (!res.ok) throw new Error(`Nasdaq API HTTP ${res.status}`);
  const json = await res.json();
  const rows = json?.data?.data?.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Nasdaq API 返回成分股列表为空");
  }
  return {
    asOfDate: json?.data?.date ?? null,
    rows: rows.map((r) => ({
      symbol: String(r.symbol || "").trim(),
      name: String(r.companyName || r.symbol || "").trim(),
      marketCap: parseMarketCap(r.marketCap),
      price: parsePrice(r.lastSalePrice),
      changePct: parsePrice(r.percentageChange),
    })),
  };
}

let cachedYahooAuth = null;

async function getYahooAuth(force = false) {
  if (!force && cachedYahooAuth && Date.now() - cachedYahooAuth.ts < 10 * 60 * 1000) {
    return cachedYahooAuth;
  }

  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
    try {
      const r1 = await fetchWithTimeout("https://fc.yahoo.com", {
        redirect: "manual",
        headers: { "User-Agent": YAHOO_UA },
      });
      const setCookie = r1.headers.get("set-cookie") || "";
      const cookie = setCookie.split(";")[0];
      if (!cookie) throw new Error("无法获取 Yahoo Cookie");

      const hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];
      for (const host of hosts) {
        const r2 = await fetchWithTimeout(`https://${host}/v1/test/getcrumb`, {
          headers: { Cookie: cookie, "User-Agent": YAHOO_UA },
        });
        if (r2.ok) {
          const crumb = (await r2.text()).trim();
          if (crumb && !crumb.includes("<html")) {
            cachedYahooAuth = { cookie, crumb, ts: Date.now() };
            return cachedYahooAuth;
          }
        }
        lastErr = new Error(`Yahoo getcrumb HTTP ${r2.status}`);
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Yahoo 鉴权失败");
}

async function fetchYahooQuotesBatch(symbols, auth) {
  const chunks = [];
  for (let i = 0; i < symbols.length; i += 45) {
    chunks.push(symbols.slice(i, i + 45));
  }

  const results = new Map();
  const responses = await Promise.all(
    chunks.map(async (chunk) => {
      const url = `https://query2.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(
        chunk.join(",")
      )}&crumb=${encodeURIComponent(auth.crumb)}`;
      let res = await fetchWithTimeout(
        url,
        { headers: { Cookie: auth.cookie, "User-Agent": YAHOO_UA } },
        15000
      );
      if (res.status === 429 || res.status === 401) {
        await new Promise((r) => setTimeout(r, 900));
        res = await fetchWithTimeout(
          url,
          { headers: { Cookie: auth.cookie, "User-Agent": YAHOO_UA } },
          15000
        );
      }
      if (!res.ok) throw new Error(`Yahoo v7 quote HTTP ${res.status}`);
      const json = await res.json();
      return json?.quoteResponse?.result ?? [];
    })
  );

  for (const list of responses) {
    for (const q of list) {
      if (q?.symbol) results.set(q.symbol, q);
    }
  }
  return results;
}

async function fetchYahooChart(symbol, range = "5y", interval = "1d") {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?range=${range}&interval=${interval}`;
  const res = await fetchWithTimeout(url, { headers: { "User-Agent": YAHOO_UA } }, 15000);
  if (!res.ok) throw new Error(`Yahoo chart ${symbol} HTTP ${res.status}`);
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result) throw new Error(`Yahoo chart ${symbol} 数据为空`);

  const timestamps = result.timestamp || [];
  const closes = result.indicators?.quote?.[0]?.close || [];
  const tzOffsetSec = result.meta?.gmtoffset ?? -18000;

  const byDate = new Map();
  for (let i = 0; i < timestamps.length; i++) {
    const close = closes[i];
    if (!Number.isFinite(close) || close <= 0) continue;
    // 用交易所本地时区偏移转 YYYY-MM-DD，避免 UTC 跨日偏移
    const localMs = (timestamps[i] + tzOffsetSec) * 1000;
    const date = new Date(localMs).toISOString().slice(0, 10);
    byDate.set(date, close);
  }

  return Array.from(byDate.entries())
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, close]) => ({ date, close }));
}

async function fetchYahooQqqTopHoldings(auth) {
  const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/QQQ?modules=topHoldings&crumb=${encodeURIComponent(
    auth.crumb
  )}`;
  const res = await fetchWithTimeout(
    url,
    { headers: { Cookie: auth.cookie, "User-Agent": YAHOO_UA } },
    15000
  );
  if (!res.ok) throw new Error(`QQQ topHoldings HTTP ${res.status}`);
  const json = await res.json();
  const holdings = json?.quoteSummary?.result?.[0]?.topHoldings?.holdings;
  if (!Array.isArray(holdings)) return new Map();

  const map = new Map();
  for (const h of holdings) {
    const sym = h?.symbol;
    const pct = h?.holdingPercent?.raw;
    if (sym && Number.isFinite(pct) && pct > 0) {
      map.set(sym, pct * 100);
    }
  }
  return map;
}

async function fetchYahooFundamentals(symbols, auth, concurrency = 4) {
  const out = new Map();
  let idx = 0;

  async function worker() {
    while (idx < symbols.length) {
      const sym = symbols[idx++];
      try {
        const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
          sym
        )}?modules=financialData,defaultKeyStatistics&crumb=${encodeURIComponent(auth.crumb)}`;
        const res = await fetchWithTimeout(
          url,
          { headers: { Cookie: auth.cookie, "User-Agent": YAHOO_UA } },
          12000
        );
        if (!res.ok) continue;
        const json = await res.json();
        const r = json?.quoteSummary?.result?.[0];
        if (!r) continue;
        const fd = r.financialData || {};
        const ks = r.defaultKeyStatistics || {};
        out.set(sym, {
          freeCashflow: toFinite(fd.freeCashflow?.raw),
          operatingCashflow: toFinite(fd.operatingCashflow?.raw),
          returnOnEquityPct: toFinite(fd.returnOnEquity?.raw) !== null ? fd.returnOnEquity.raw * 100 : null,
          profitMarginPct: toFinite(fd.profitMargins?.raw) !== null ? fd.profitMargins.raw * 100 : null,
          revenueGrowthPct: toFinite(fd.revenueGrowth?.raw) !== null ? fd.revenueGrowth.raw * 100 : null,
          evToEbitda: toFinite(ks.enterpriseToEbitda?.raw),
          pegRatio: toFinite(ks.pegRatio?.raw),
        });
      } catch {
        // 单股静默降级
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, symbols.length) }, worker));
  return out;
}

export async function buildFreshSnapshot() {
  const sourceStatus = {
    fred: { ok: false, note: "" },
    nasdaq: { ok: false, note: "" },
    yahooQuotes: { ok: false, note: "" },
    yahooFundamentals: { ok: false, note: "" },
    yahooCharts: { ok: false, note: "" },
  };

  // 并行拉取 FRED 利率、Nasdaq-100 成分股、Yahoo 鉴权及 5 年历史 K 线
  const [dgs10Res, dfii10Res, nasdaqRes, authRes, chartResults] = await Promise.all([
    fetchFredSeries("DGS10").catch((e) => ({ error: e.message })),
    fetchFredSeries("DFII10").catch((e) => ({ error: e.message })),
    fetchNasdaqConstituents().catch((e) => ({ error: e.message })),
    getYahooAuth().catch((e) => ({ error: e.message })),
    Promise.allSettled([
      fetchYahooChart("^NDX"),
      fetchYahooChart("QQQ"),
      fetchYahooChart("QQQE"),
      fetchYahooChart("SPY"),
      fetchYahooChart("^VXN"),
    ]),
  ]);

  const dgs10Series = Array.isArray(dgs10Res) ? dgs10Res : [];
  const dfii10Series = Array.isArray(dfii10Res) ? dfii10Res : [];
  if (dgs10Series.length > 0 && dfii10Series.length > 0) {
    sourceStatus.fred = {
      ok: true,
      note: `DGS10 (${dgs10Series[dgs10Series.length - 1].date}) / DFII10 (${
        dfii10Series[dfii10Series.length - 1].date
      })`,
    };
  } else {
    sourceStatus.fred = {
      ok: false,
      note: dgs10Res?.error || dfii10Res?.error || "FRED 读取失败",
    };
  }

  const nasdaqRows = nasdaqRes?.rows || [];
  if (nasdaqRows.length > 0) {
    sourceStatus.nasdaq = {
      ok: true,
      note: `${nasdaqRows.length} 只成分股 (${nasdaqRes.asOfDate || "latest"})`,
    };
  } else {
    throw new Error(`核心成分股列表拉取失败: ${nasdaqRes?.error || "unknown"}`);
  }

  const [ndxChartRes, qqqChartRes, qqqeChartRes, spyChartRes, vxnChartRes] = chartResults;
  const ndxSeries = ndxChartRes.status === "fulfilled" ? ndxChartRes.value : [];
  const qqqSeries = qqqChartRes.status === "fulfilled" ? qqqChartRes.value : [];
  const qqqeSeries = qqqeChartRes.status === "fulfilled" ? qqqeChartRes.value : [];
  const spySeries = spyChartRes.status === "fulfilled" ? spyChartRes.value : [];
  const vxnSeries = vxnChartRes.status === "fulfilled" ? vxnChartRes.value : [];

  sourceStatus.yahooCharts = {
    ok: ndxSeries.length > 0 && qqqSeries.length > 0,
    note: `NDX ${ndxSeries.length}d · QQQ ${qqqSeries.length}d · QQQE ${qqqeSeries.length}d`,
  };

  if (authRes?.error) {
    throw new Error(`Yahoo 鉴权失败: ${authRes.error}`);
  }
  const auth = authRes;

  const indexSymbols = ["^NDX", "QQQ", "QQQE", "SPY", "^GSPC", "^VXN"];
  const constituentYahooSyms = nasdaqRows.map((r) => toYahooSymbol(r.symbol));
  const allSymbols = Array.from(new Set([...indexSymbols, ...constituentYahooSyms]));

  const [quoteMap, qqqOfficialTopWeights] = await Promise.all([
    fetchYahooQuotesBatch(allSymbols, auth),
    fetchYahooQqqTopHoldings(auth).catch(() => new Map()),
  ]);

  sourceStatus.yahooQuotes = {
    ok: quoteMap.size > 0,
    note: `已报价 ${quoteMap.size}/${allSymbols.length} 个标的`,
  };

  // 合并成分股行情与市值
  const merged = nasdaqRows.map((row) => {
    const ySym = toYahooSymbol(row.symbol);
    const q = quoteMap.get(ySym) || {};
    const mcap = toFinite(q.marketCap) ?? row.marketCap ?? 0;
    return {
      symbol: row.symbol,
      yahooSymbol: ySym,
      name: q.shortName || q.longName || row.name,
      price: toFinite(q.regularMarketPrice) ?? row.price,
      changePct: toFinite(q.regularMarketChangePercent) ?? row.changePct,
      marketCap: mcap,
      trailingPE: toFinite(q.trailingPE),
      forwardPE: toFinite(q.forwardPE),
      epsTrailing: toFinite(q.epsTrailingTwelveMonths),
      epsForward: toFinite(q.epsForward),
      priceToBook: toFinite(q.priceToBook),
      fiftyTwoWeekHigh: toFinite(q.fiftyTwoWeekHigh),
      qqqOfficialWeightPct: qqqOfficialTopWeights.get(ySym) ?? qqqOfficialTopWeights.get(row.symbol) ?? null,
    };
  });

  // 按市值计算原始权重，并为 QQQ 官方前 10 重仓补充真实修正权重展示
  const totalMcap = merged.reduce((acc, item) => acc + (item.marketCap > 0 ? item.marketCap : 0), 0);
  for (const item of merged) {
    item.mcapWeightPct = totalMcap > 0 && item.marketCap > 0 ? (item.marketCap / totalMcap) * 100 : 0;
    item.weightPct = item.qqqOfficialWeightPct ?? item.mcapWeightPct;
  }

  // 排序：优先按 QQQ 官方权重或市值降序取前 12 只深挖现金流/CapEx/ROE
  const sortedByWeight = [...merged].sort((a, b) => b.weightPct - a.weightPct);
  const top12Syms = sortedByWeight.slice(0, 12).map((x) => x.yahooSymbol);
  const fundamentalsMap = await fetchYahooFundamentals(top12Syms, auth, 4);

  sourceStatus.yahooFundamentals = {
    ok: fundamentalsMap.size > 0,
    note: `Top 12 财报质量已覆盖 ${fundamentalsMap.size}/12 只`,
  };

  // 计算 Top 12 详情及聚合 FCF Yield / CapEx 占比
  let sumMcapTop12 = 0;
  let sumFcfTop12 = 0;
  let sumOcfForCapex = 0;
  let sumCapexTop12 = 0;
  let sumRoeWeight = 0;
  let sumRoeWeighted = 0;
  let sumMarginWeight = 0;
  let sumMarginWeighted = 0;

  const topHoldings = sortedByWeight.slice(0, 12).map((item, index) => {
    const fd = fundamentalsMap.get(item.yahooSymbol) || {};
    const fcf = fd.freeCashflow ?? null;
    const ocf = fd.operatingCashflow ?? null;
    const capex = Number.isFinite(ocf) && Number.isFinite(fcf) && ocf >= fcf ? ocf - fcf : null;
    const capexToOcfPct =
      Number.isFinite(capex) && Number.isFinite(ocf) && ocf > 0 ? (capex / ocf) * 100 : null;
    const fcfYieldPct =
      Number.isFinite(fcf) && Number.isFinite(item.marketCap) && item.marketCap > 0
        ? (fcf / item.marketCap) * 100
        : null;

    if (Number.isFinite(fcf) && item.marketCap > 0) {
      sumMcapTop12 += item.marketCap;
      sumFcfTop12 += fcf;
    }
    if (Number.isFinite(capex) && Number.isFinite(ocf) && ocf > 0) {
      sumOcfForCapex += ocf;
      sumCapexTop12 += capex;
    }
    if (Number.isFinite(fd.returnOnEquityPct) && item.weightPct > 0) {
      sumRoeWeight += item.weightPct;
      sumRoeWeighted += fd.returnOnEquityPct * item.weightPct;
    }
    if (Number.isFinite(fd.profitMarginPct) && item.weightPct > 0) {
      sumMarginWeight += item.weightPct;
      sumMarginWeighted += fd.profitMarginPct * item.weightPct;
    }

    const drawdown52wPct =
      Number.isFinite(item.price) && Number.isFinite(item.fiftyTwoWeekHigh) && item.fiftyTwoWeekHigh > 0
        ? ((item.price - item.fiftyTwoWeekHigh) / item.fiftyTwoWeekHigh) * 100
        : null;

    return {
      rank: index + 1,
      symbol: item.symbol,
      name: item.name,
      weightPct: round(item.weightPct, 2),
      weightSource: item.qqqOfficialWeightPct !== null ? "QQQ" : "MCAP",
      price: round(item.price, 2),
      changePct: round(item.changePct, 2),
      drawdown52wPct: round(drawdown52wPct, 2),
      marketCap: item.marketCap,
      forwardPE: round(item.forwardPE, 2),
      trailingPE: round(item.trailingPE, 2),
      fcf,
      ocf,
      capex,
      fcfYieldPct: round(fcfYieldPct, 2),
      capexToOcfPct: round(capexToOcfPct, 1),
      roePct: round(fd.returnOnEquityPct, 1),
      profitMarginPct: round(fd.profitMarginPct, 1),
      revenueGrowthPct: round(fd.revenueGrowthPct, 1),
      evToEbitda: round(fd.evToEbitda, 2),
    };
  });

  // Top 10 集中度：若 QQQ 官方前 10 都有权重，使用 QQQ 官方前 10 之和，否则回退到 mcapWeightPct 前 10 之和
  const qqqTop10Vals = Array.from(qqqOfficialTopWeights.values());
  const top10WeightPct =
    qqqTop10Vals.length >= 10
      ? qqqTop10Vals.slice(0, 10).reduce((a, b) => a + b, 0)
      : [...merged]
          .sort((a, b) => b.mcapWeightPct - a.mcapWeightPct)
          .slice(0, 10)
          .reduce((a, b) => a + b.mcapWeightPct, 0);

  // 核心估值指标（统一使用 mcapWeightPct 做全指数 101 只成分股市值加权，保证口径一致）
  const weightedForwardRes = computeHarmonicWeightedPE(merged, "mcapWeightPct", "forwardPE");
  const weightedTrailingRes = computeHarmonicWeightedPE(merged, "mcapWeightPct", "trailingPE");
  const equalForwardPE = computeEqualHarmonicPE(merged, "forwardPE");
  const medianForwardPE = computeMedian(merged.map((m) => m.forwardPE));
  const growthPegRes = computeImpliedGrowthAndPeg(merged, "mcapWeightPct", weightedForwardRes.value);
  const peDistribution = computePeDistribution(merged);

  // 利率最新值与单日变化（bps）
  const latestUs10y = dgs10Series.length > 0 ? dgs10Series[dgs10Series.length - 1] : null;
  const prevUs10y = dgs10Series.length > 1 ? dgs10Series[dgs10Series.length - 2] : null;
  const latestTips10y = dfii10Series.length > 0 ? dfii10Series[dfii10Series.length - 1] : null;
  const prevTips10y = dfii10Series.length > 1 ? dfii10Series[dfii10Series.length - 2] : null;

  const us10yYield = latestUs10y?.value ?? null;
  const tips10yYield = latestTips10y?.value ?? null;
  const breakeven10y =
    Number.isFinite(us10yYield) && Number.isFinite(tips10yYield) ? us10yYield - tips10yYield : null;

  const earningsYieldPct =
    Number.isFinite(weightedForwardRes.value) && weightedForwardRes.value > 0
      ? (1 / weightedForwardRes.value) * 100
      : null;
  const erpNominalPct =
    Number.isFinite(earningsYieldPct) && Number.isFinite(us10yYield)
      ? earningsYieldPct - us10yYield
      : null;
  const erpRealSpreadPct =
    Number.isFinite(earningsYieldPct) && Number.isFinite(tips10yYield)
      ? earningsYieldPct - tips10yYield
      : null;

  // 指数 & ETF 行情技术统计
  const ndxStats = computeSeriesStats(ndxSeries, quoteMap.get("^NDX"));
  const qqqQuote = quoteMap.get("QQQ") || {};
  const qqqeQuote = quoteMap.get("QQQE") || {};
  const spyQuote = quoteMap.get("SPY") || {};
  const vxnQuote = quoteMap.get("^VXN") || {};

  const qqqStats = computeSeriesStats(qqqSeries, qqqQuote);
  const qqqeStats = computeSeriesStats(qqqeSeries, qqqeQuote);
  const spyStats = computeSeriesStats(spySeries, spyQuote);

  const qqqTrailingPE = toFinite(qqqQuote.trailingPE);
  const spyTrailingPE = toFinite(spyQuote.trailingPE);
  const qqqSpyTrailingPeRatio =
    qqqTrailingPE && spyTrailingPE ? qqqTrailingPE / spyTrailingPE : null;

  const vxnLatest =
    toFinite(vxnQuote.regularMarketPrice) ??
    (vxnSeries.length > 0 ? vxnSeries[vxnSeries.length - 1].close : null);

  const topHoldingsAgg = {
    fcfYieldPct: sumMcapTop12 > 0 ? round((sumFcfTop12 / sumMcapTop12) * 100, 2) : null,
    capexToOcfPct: sumOcfForCapex > 0 ? round((sumCapexTop12 / sumOcfForCapex) * 100, 1) : null,
    weightedRoePct: sumRoeWeight > 0 ? round(sumRoeWeighted / sumRoeWeight, 1) : null,
    weightedMarginPct: sumMarginWeight > 0 ? round(sumMarginWeighted / sumMarginWeight, 1) : null,
    totalFcf: sumFcfTop12 || null,
    totalCapex: sumCapexTop12 || null,
    totalOcf: sumOcfForCapex || null,
  };

  const summary = {
    ndx: {
      price: ndxStats.latestPrice,
      changePct: ndxStats.changePct,
      ma200: ndxStats.ma200,
      aboveMa200Pct: ndxStats.aboveMa200Pct,
      high52w: ndxStats.high52w,
      drawdownFrom52wHighPct: ndxStats.drawdownFrom52wHighPct,
      ytdPct: ndxStats.ytdPct,
    },
    qqq: {
      price: qqqStats.latestPrice,
      changePct: qqqStats.changePct,
      high52w: qqqStats.high52w,
      drawdownFrom52wHighPct: qqqStats.drawdownFrom52wHighPct,
      ytdPct: qqqStats.ytdPct,
      officialTrailingPE: round(qqqTrailingPE, 2),
      dividendYieldPct: toFinite(qqqQuote.trailingAnnualDividendYield) !== null
        ? round(qqqQuote.trailingAnnualDividendYield * 100, 2)
        : null,
    },
    qqqe: {
      price: qqqeStats.latestPrice,
      changePct: qqqeStats.changePct,
      ytdPct: qqqeStats.ytdPct,
      officialTrailingPE: round(toFinite(qqqeQuote.trailingPE), 2),
      equalForwardPE: round(equalForwardPE, 2),
    },
    spy: {
      price: spyStats.latestPrice,
      ytdPct: spyStats.ytdPct,
      officialTrailingPE: round(spyTrailingPE, 2),
    },
    qqqSpyTrailingPeRatio: round(qqqSpyTrailingPeRatio, 2),
    vxn: round(vxnLatest, 2),
    weightedForwardPE: round(weightedForwardRes.value, 2),
    weightedTrailingPE: round(weightedTrailingRes.value, 2),
    medianForwardPE: round(medianForwardPE, 2),
    coverageCount: weightedForwardRes.coveredCount,
    constituentCount: merged.length,
    coverageWeightPct: round(weightedForwardRes.coveredWeightPct, 1),
    impliedEpsGrowthPct: round(growthPegRes.impliedEpsGrowthPct, 1),
    indexPeg: round(growthPegRes.peg, 2),
    earningsYieldPct: round(earningsYieldPct, 2),
    us10yYield: round(us10yYield, 2),
    us10yDate: latestUs10y?.date ?? null,
    us10yDeltaBps:
      latestUs10y && prevUs10y ? Math.round((latestUs10y.value - prevUs10y.value) * 100) : null,
    tips10yYield: round(tips10yYield, 2),
    tips10yDate: latestTips10y?.date ?? null,
    tips10yDeltaBps:
      latestTips10y && prevTips10y ? Math.round((latestTips10y.value - prevTips10y.value) * 100) : null,
    breakeven10yPct: round(breakeven10y, 2),
    erpNominalPct: round(erpNominalPct, 2),
    erpRealSpreadPct: round(erpRealSpreadPct, 2),
    top10WeightPct: round(top10WeightPct, 1),
    topHoldingsAgg,
  };

  const signals = evaluateSignals(summary);
  const charts = buildAlignedCharts({
    ndxEnriched: ndxStats.enriched,
    qqqSeries,
    qqqeSeries,
    spySeries,
    vxnSeries,
    dgs10Series,
    dfii10Series,
  });

  return {
    generatedAt: new Date().toISOString(),
    asOfDate: nasdaqRes.asOfDate || ndxStats.enriched[ndxStats.enriched.length - 1]?.date || null,
    sourceStatus,
    summary,
    signals,
    peDistribution,
    topHoldings,
    charts,
  };
}

export async function readCachedSnapshot() {
  for (const candidate of [SNAPSHOT_PATH, BUNDLED_SNAPSHOT_PATH]) {
    try {
      const raw = await fs.readFile(candidate, "utf-8");
      return JSON.parse(raw);
    } catch {
      // try next fallback path
    }
  }
  return null;
}

export async function writeCachedSnapshot(snapshot) {
  await fs.mkdir(path.dirname(SNAPSHOT_PATH), { recursive: true });
  await fs.writeFile(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2), "utf-8");
}

let inflightRefresh = null;

export async function getSnapshot({ forceRefresh = false } = {}) {
  const cached = await readCachedSnapshot();
  if (!forceRefresh && cached?.generatedAt) {
    const ageMs = Date.now() - Date.parse(cached.generatedAt);
    if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < CACHE_TTL_MS) {
      return { snapshot: cached, fromCache: true, stale: false };
    }
  }

  if (!inflightRefresh) {
    inflightRefresh = (async () => {
      try {
        const fresh = await buildFreshSnapshot();
        try {
          await writeCachedSnapshot(fresh);
        } catch (writeErr) {
          console.warn(
            `[ndx-dashboard] 写入缓存失败 (不影响返回实时数据): ${
              writeErr instanceof Error ? writeErr.message : String(writeErr)
            }`
          );
        }
        return { snapshot: fresh, fromCache: false, stale: false };
      } catch (err) {
        if (cached) {
          return {
            snapshot: cached,
            fromCache: true,
            stale: true,
            refreshError: err instanceof Error ? err.message : String(err),
          };
        }
        throw err;
      } finally {
        inflightRefresh = null;
      }
    })();
  }

  return inflightRefresh;
}

// CLI 直接抓取模式：node server/fetcher.mjs --once
if (process.argv.includes("--once")) {
  const start = Date.now();
  console.log("[ndx-dashboard] 正在从 Nasdaq / Yahoo Finance / FRED 抓取最新数据...");
  const { snapshot } = await getSnapshot({ forceRefresh: true });
  const elapsed = ((Date.now() - start) / 1000).toFixed(2);
  console.log(
    `[ndx-dashboard] 抓取完成 (${elapsed}s) -> ${SNAPSHOT_PATH}\n` +
      `  NDX: ${snapshot.summary.ndx.price} (${snapshot.summary.ndx.drawdownFrom52wHighPct}% from 52W high)\n` +
      `  Weighted Forward P/E: ${snapshot.summary.weightedForwardPE}x (${snapshot.summary.coverageCount}/${snapshot.summary.constituentCount} 只)\n` +
      `  US10Y: ${snapshot.summary.us10yYield}% | TIPS 10Y: ${snapshot.summary.tips10yYield}% | Nominal ERP: ${snapshot.summary.erpNominalPct}%\n` +
      `  PEG: ${snapshot.summary.indexPeg} | Implied EPS Growth: ${snapshot.summary.impliedEpsGrowthPct}%`
  );
}
