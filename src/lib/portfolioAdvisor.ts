import type { FearGreedItem, MacroAnchorItem, WatchlistRoute } from '../components/OverviewHub';

export type HoldingCurrency = 'USD' | 'HKD' | 'CNY';
export type DisplayCurrency = 'USD' | 'CNY';

export interface PortfolioHolding {
  id: string;
  symbol: string;
  name: string;
  currency: HoldingCurrency;
  shares: number;
  avgCost: number;
}

export interface PortfolioCash {
  USD: number;
  CNY: number;
  HKD: number;
}

export interface PortfolioData {
  updatedAt: string;
  cash: PortfolioCash;
  holdings: PortfolioHolding[];
}

export interface QuoteEntry {
  symbol: string;
  price: number | null;
  prevClose: number | null;
  change: number | null;
  changePct: number | null;
  currency: string | null;
  live: boolean;
}

export interface FxRates {
  usdToCny: number;
  usdToHkd: number;
  fetchedAt: string;
}

export interface PortfolioApiResponse {
  portfolio: PortfolioData;
  quotes: Record<string, QuoteEntry>;
  fx: FxRates;
  storageDriver: string;
}

export interface CashBreakdownItem {
  currency: HoldingCurrency;
  label: string;
  nativeAmount: number;
  usdValue: number;
  displayValue: number;
  weightOfTotalPct: number;
  weightOfCashPct: number;
  costWeightOfTotalPct: number;
}

export interface ComputedHolding {
  id: string;
  symbol: string;
  name: string;
  currency: HoldingCurrency;
  shares: number;
  avgCost: number;
  price: number;
  live: boolean;
  dayChangePct: number | null;
  nativeCost: number;
  nativeValue: number;
  nativePnl: number;
  pnlPct: number;
  nativeDayPnl: number;
  displayValue: number;
  displayCost: number;
  displayPnl: number;
  displayDayPnl: number;
  usdValue: number;
  usdPnl: number;
  weightPct: number;
  equityWeightPct: number;
  costWeightPct: number;
  costEquityWeightPct: number;
  breakevenGainPct: number | null;
  pnlSharePct: number;
  routeTarget: Exclude<WatchlistRoute, 'overview' | 'portfolio'> | null;
}

export interface AdviceItem {
  id: string;
  tone: 'emerald' | 'amber' | 'rose' | 'sky';
  badge: string;
  title: string;
  detail: string;
}

export interface PortfolioSummary {
  displayCurrency: DisplayCurrency;
  totalNetWorth: number;
  altCurrencyNetWorth: number;
  altCurrency: DisplayCurrency;
  totalEquityValue: number;
  totalCostValue: number;
  totalCapitalValue: number;
  totalCashValue: number;
  equityRatioPct: number;
  cashRatioPct: number;
  costEquityRatioPct: number;
  costCashRatioPct: number;
  totalUnrealizedPnl: number;
  totalUnrealizedPnlPct: number;
  totalEquityPnlPct: number;
  totalDayPnl: number;
  holdings: ComputedHolding[];
  cashBreakdown: CashBreakdownItem[];
  advice: AdviceItem[];
  currencySplit: {
    usdPct: number;
    hkdPct: number;
    cnyPct: number;
  };
}

const CRYPTO_BETA_SYMBOLS = new Set(['CRCL', 'COIN', 'BTC-USD', 'ETH-USD', 'MSTR', 'HOOD']);

function toUsd(amount: number, currency: HoldingCurrency, fx: FxRates): number {
  if (currency === 'USD') return amount;
  if (currency === 'HKD') return amount / (fx.usdToHkd || 7.78);
  return amount / (fx.usdToCny || 7.25);
}

function fromUsd(usd: number, displayCurrency: DisplayCurrency, fx: FxRates): number {
  return displayCurrency === 'CNY' ? usd * (fx.usdToCny || 7.25) : usd;
}

function inferRoute(symbol: string): Exclude<WatchlistRoute, 'overview' | 'portfolio'> | null {
  const s = symbol.toUpperCase();
  if (s === 'CRCL') return 'circle';
  if (s === 'GOOG' || s === 'GOOGL') return 'google';
  if (s === '0700.HK' || s === '00700.HK' || s === '0700') return 'tencent';
  return null;
}

export function formatCurrencyAmount(
  value: number,
  currency: DisplayCurrency | HoldingCurrency,
  compact = false,
): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const sym = currency === 'USD' ? '$' : currency === 'HKD' ? 'HK$' : '¥';
  if (compact && currency === 'CNY' && abs >= 10000) {
    return `${sign}${sym}${(abs / 10000).toFixed(2)}万`;
  }
  if (compact && abs >= 100000) {
    return `${sign}${sym}${(abs / 1000).toFixed(1)}k`;
  }
  return `${sign}${sym}${abs.toLocaleString('en-US', {
    minimumFractionDigits: abs >= 1000 ? 0 : 2,
    maximumFractionDigits: abs >= 1000 ? 0 : 2,
  })}`;
}

export function formatNativePrice(value: number, currency: HoldingCurrency): string {
  const sym = currency === 'USD' ? '$' : currency === 'HKD' ? 'HK$' : '¥';
  return `${sym}${value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function computePortfolioSummary(params: {
  portfolio: PortfolioData;
  quotes: Record<string, QuoteEntry>;
  fx: FxRates;
  displayCurrency: DisplayCurrency;
  sentiment: {
    usStock: FearGreedItem;
    crypto: FearGreedItem;
    macro: {
      us10y: MacroAnchorItem;
      vix: MacroAnchorItem;
      dxy: MacroAnchorItem;
      btc: MacroAnchorItem;
    };
  };
}): PortfolioSummary {
  const { portfolio, quotes, fx, displayCurrency, sentiment } = params;

  const cashUsd =
    toUsd(portfolio.cash.USD || 0, 'USD', fx) +
    toUsd(portfolio.cash.CNY || 0, 'CNY', fx) +
    toUsd(portfolio.cash.HKD || 0, 'HKD', fx);

  let usdAssetBucket = toUsd(portfolio.cash.USD || 0, 'USD', fx);
  let hkdAssetBucket = toUsd(portfolio.cash.HKD || 0, 'HKD', fx);
  let cnyAssetBucket = toUsd(portfolio.cash.CNY || 0, 'CNY', fx);

  const rawHoldings = portfolio.holdings.map((h) => {
    const q = quotes[h.symbol];
    const price = q?.price ?? h.avgCost;
    const prevClose = q?.prevClose ?? price;
    const nativeCost = h.shares * h.avgCost;
    const nativeValue = h.shares * price;
    const nativePnl = nativeValue - nativeCost;
    const pnlPct = nativeCost > 0 ? (nativePnl / nativeCost) * 100 : 0;
    const nativeDayPnl = q?.live ? h.shares * (price - prevClose) : 0;

    const usdValue = toUsd(nativeValue, h.currency, fx);
    const usdCost = toUsd(nativeCost, h.currency, fx);
    const usdPnl = toUsd(nativePnl, h.currency, fx);
    const usdDayPnl = toUsd(nativeDayPnl, h.currency, fx);

    if (h.currency === 'USD') usdAssetBucket += usdValue;
    else if (h.currency === 'HKD') hkdAssetBucket += usdValue;
    else cnyAssetBucket += usdValue;

    return {
      ...h,
      price,
      live: Boolean(q?.live),
      dayChangePct: q?.changePct ?? null,
      nativeCost,
      nativeValue,
      nativePnl,
      pnlPct,
      nativeDayPnl,
      usdValue,
      usdCost,
      usdPnl,
      usdDayPnl,
      routeTarget: inferRoute(h.symbol),
    };
  });

  const totalEquityUsd = rawHoldings.reduce((sum, h) => sum + h.usdValue, 0);
  const totalCostUsd = rawHoldings.reduce((sum, h) => sum + h.usdCost, 0);
  const totalPnlUsd = rawHoldings.reduce((sum, h) => sum + h.usdPnl, 0);
  const totalDayPnlUsd = rawHoldings.reduce((sum, h) => sum + h.usdDayPnl, 0);
  const totalNetWorthUsd = totalEquityUsd + cashUsd;

  const totalCapitalUsd = totalCostUsd + cashUsd;
  const totalAbsPnlUsd = rawHoldings.reduce((sum, h) => sum + Math.abs(h.usdPnl), 0);

  const holdings: ComputedHolding[] = rawHoldings
    .map((h) => ({
      id: h.id,
      symbol: h.symbol,
      name: h.name,
      currency: h.currency,
      shares: h.shares,
      avgCost: h.avgCost,
      price: h.price,
      live: h.live,
      dayChangePct: h.dayChangePct,
      nativeCost: h.nativeCost,
      nativeValue: h.nativeValue,
      nativePnl: h.nativePnl,
      pnlPct: h.pnlPct,
      nativeDayPnl: h.nativeDayPnl,
      displayValue: fromUsd(h.usdValue, displayCurrency, fx),
      displayCost: fromUsd(h.usdCost, displayCurrency, fx),
      displayPnl: fromUsd(h.usdPnl, displayCurrency, fx),
      displayDayPnl: fromUsd(h.usdDayPnl, displayCurrency, fx),
      usdValue: h.usdValue,
      usdPnl: h.usdPnl,
      weightPct: totalNetWorthUsd > 0 ? (h.usdValue / totalNetWorthUsd) * 100 : 0,
      equityWeightPct: totalEquityUsd > 0 ? (h.usdValue / totalEquityUsd) * 100 : 0,
      costWeightPct: totalCapitalUsd > 0 ? (h.usdCost / totalCapitalUsd) * 100 : 0,
      costEquityWeightPct: totalCostUsd > 0 ? (h.usdCost / totalCostUsd) * 100 : 0,
      breakevenGainPct:
        h.price > 0 && h.price < h.avgCost ? ((h.avgCost - h.price) / h.price) * 100 : null,
      pnlSharePct: totalAbsPnlUsd > 0 ? (Math.abs(h.usdPnl) / totalAbsPnlUsd) * 100 : 0,
      routeTarget: h.routeTarget,
    }))
    .sort((a, b) => b.usdValue - a.usdValue);

  const cashDefs: Array<{ currency: HoldingCurrency; label: string; amount: number }> = [
    { currency: 'USD', label: '美元现金 (USD)', amount: portfolio.cash.USD || 0 },
    { currency: 'CNY', label: '人民币现金 (CNY)', amount: portfolio.cash.CNY || 0 },
    { currency: 'HKD', label: '港币现金 (HKD)', amount: portfolio.cash.HKD || 0 },
  ];

  const cashBreakdown: CashBreakdownItem[] = cashDefs
    .filter((c) => c.amount > 0)
    .map((c) => {
      const usdValue = toUsd(c.amount, c.currency, fx);
      return {
        currency: c.currency,
        label: c.label,
        nativeAmount: c.amount,
        usdValue,
        displayValue: fromUsd(usdValue, displayCurrency, fx),
        weightOfTotalPct: totalNetWorthUsd > 0 ? (usdValue / totalNetWorthUsd) * 100 : 0,
        weightOfCashPct: cashUsd > 0 ? (usdValue / cashUsd) * 100 : 0,
        costWeightOfTotalPct: totalCapitalUsd > 0 ? (usdValue / totalCapitalUsd) * 100 : 0,
      };
    })
    .sort((a, b) => b.usdValue - a.usdValue);

  const equityRatioPct = totalNetWorthUsd > 0 ? (totalEquityUsd / totalNetWorthUsd) * 100 : 0;
  const cashRatioPct = totalNetWorthUsd > 0 ? (cashUsd / totalNetWorthUsd) * 100 : 0;
  const costEquityRatioPct = totalCapitalUsd > 0 ? (totalCostUsd / totalCapitalUsd) * 100 : 0;
  const costCashRatioPct = totalCapitalUsd > 0 ? (cashUsd / totalCapitalUsd) * 100 : 0;
  const totalUnrealizedPnlPct = totalCapitalUsd > 0 ? (totalPnlUsd / totalCapitalUsd) * 100 : 0;
  const totalEquityPnlPct = totalCostUsd > 0 ? (totalPnlUsd / totalCostUsd) * 100 : 0;

  const altCurrency: DisplayCurrency = displayCurrency === 'USD' ? 'CNY' : 'USD';
  const currencySplit = {
    usdPct: totalNetWorthUsd > 0 ? (usdAssetBucket / totalNetWorthUsd) * 100 : 0,
    hkdPct: totalNetWorthUsd > 0 ? (hkdAssetBucket / totalNetWorthUsd) * 100 : 0,
    cnyPct: totalNetWorthUsd > 0 ? (cnyAssetBucket / totalNetWorthUsd) * 100 : 0,
  };

  // --- Rule-Based Advisor ---
  const advice: AdviceItem[] = [];
  const usVal = sentiment.usStock.value;
  const cryptoVal = sentiment.crypto.value;
  const vixVal = sentiment.macro.vix.price;
  const us10yVal = sentiment.macro.us10y.price;

  const isEquityFear = (usVal !== null && usVal < 25) || (vixVal !== null && vixVal >= 25);
  const isEquityGreed = (usVal !== null && usVal > 75) || (vixVal !== null && vixVal < 15);

  // Rule A: Cash vs Sentiment/VIX
  if (isEquityFear && cashRatioPct >= 25) {
    const cues: string[] = [];
    if (usVal !== null) cues.push(`美股恐慌指数 ${usVal}`);
    if (vixVal !== null) cues.push(`VIX ${vixVal.toFixed(1)}`);
    advice.push({
      id: 'cash-sentiment',
      tone: 'emerald',
      badge: '逆向窗口',
      title: `情绪冰点 + 现金充裕（${cashRatioPct.toFixed(1)}%），可分批左侧布局`,
      detail: `当前${cues.join('、')}处于恐慌高波区，而你保留了 ${cashRatioPct.toFixed(1)}% 的现金弹药。建议将闲置现金拆分为 3–4 批，逢低优先补仓基本面最稳、占比相对轻的核心仓，单次动用不超过可用现金的 20%–25%。`,
    });
  } else if (isEquityGreed && cashRatioPct < 20) {
    advice.push({
      id: 'cash-sentiment',
      tone: 'rose',
      badge: '防守提示',
      title: `情绪偏热且现金偏薄（${cashRatioPct.toFixed(1)}%），建议逢高补充现金垫`,
      detail: '市场处于贪婪/低波安逸区，建议对涨幅较大或占比偏高的仓位分批止盈，将现金储备恢复至 20%–25% 以上以应对突发波动。',
    });
  } else if (cashRatioPct < 15) {
    advice.push({
      id: 'cash-sentiment',
      tone: 'amber',
      badge: '现金偏低',
      title: `现金占比仅 ${cashRatioPct.toFixed(1)}%（低于 15% 安全垫）`,
      detail: '流动性储备偏薄，建议暂停追高，避免在情绪波动期被迫被动减仓，等待反弹或新资金注入后再调仓。',
    });
  } else {
    advice.push({
      id: 'cash-sentiment',
      tone: 'sky',
      badge: '配比均衡',
      title: `股现配比健康（股票 ${equityRatioPct.toFixed(1)}% / 现金 ${cashRatioPct.toFixed(1)}%）`,
      detail: `当前美股情绪${usVal !== null ? `为 ${usVal}（${sentiment.usStock.labelZh}）` : '同步中'}，现金安全垫充足，按既定计划持有并等待极端情绪再做加减仓。`,
    });
  }

  // Rule B: Single-Stock Concentration
  const topHolding = holdings[0];
  if (topHolding) {
    if (topHolding.weightPct >= 40) {
      advice.push({
        id: 'concentration',
        tone: 'rose',
        badge: '集中警告',
        title: `${topHolding.name} 占总资产 ${topHolding.weightPct.toFixed(1)}%（超 40% 警戒线）`,
        detail: `单一标的仓位过重，建议暂停继续加仓 ${topHolding.symbol}，后续若遇反弹优先控制单票敞口，把新增现金分散到其他低位核心标的。`,
      });
    } else if (topHolding.weightPct >= 30) {
      const lighterCore = holdings.find((h) => h.id !== topHolding.id && !CRYPTO_BETA_SYMBOLS.has(h.symbol));
      advice.push({
        id: 'concentration',
        tone: 'amber',
        badge: '重仓提示',
        title: `第一重仓 ${topHolding.name} 占总资产 ${topHolding.weightPct.toFixed(1)}%`,
        detail: `已接近 35%–40% 单票上限；后续若在恐慌期动用现金补仓，建议严格控制 ${topHolding.symbol} 加仓幅度${
          lighterCore
            ? `，优先把弹药分配给仓位较轻的 ${lighterCore.name}（当前 ${lighterCore.weightPct.toFixed(1)}%）`
            : ''
        }。`,
      });
    } else {
      advice.push({
        id: 'concentration',
        tone: 'emerald',
        badge: '分散良好',
        title: `持仓分散度健康（单票最高 ${topHolding.weightPct.toFixed(1)}%）`,
        detail: `当前第一大持仓为 ${topHolding.name}，未触及 30%–40% 集中度警戒区，各标的留有充足调节空间。`,
      });
    }
  }

  // Rule C: Crypto / High-Beta Exposure & Deep Drawdown
  const cryptoHoldings = holdings.filter((h) => CRYPTO_BETA_SYMBOLS.has(h.symbol));
  if (cryptoHoldings.length > 0) {
    const cryptoWeightPct = cryptoHoldings.reduce((s, h) => s + h.weightPct, 0);
    const mainCrypto = cryptoHoldings[0];
    if (cryptoWeightPct > 18) {
      advice.push({
        id: 'crypto-risk',
        tone: 'rose',
        badge: '高波风控',
        title: `加密关联仓位达 ${cryptoWeightPct.toFixed(1)}%（高于 15%–18% 上限）`,
        detail: `${mainCrypto.symbol} 等高波动标的波动率远高于大盘，建议不要继续追高加仓，逢加密情绪回暖时适当把总占比控回 15% 以内。`,
      });
    } else if (cryptoVal !== null && cryptoVal < 25) {
      advice.push({
        id: 'crypto-risk',
        tone: 'sky',
        badge: '高波纪律',
        title: `加密敞口 ${cryptoWeightPct.toFixed(1)}% 可控 · 加密情绪 ${cryptoVal}（极度恐慌）`,
        detail: `${mainCrypto.name} 虽当前浮盈亏 ${mainCrypto.pnlPct >= 0 ? '+' : ''}${mainCrypto.pnlPct.toFixed(1)}%，但占总资产仅 ${mainCrypto.weightPct.toFixed(1)}%（在 15% 风控线内）。情绪冰点不宜恐慌割肉；若想摊薄成本，建议等走势企稳再小批介入并严控总占比 ≤15%。`,
      });
    }
  }

  // Rule D: FX & Rate Hedge Structure
  const hasCrcl = holdings.some((h) => h.symbol === 'CRCL');
  const hasTech = holdings.some((h) => h.symbol === 'GOOG' || h.symbol === 'GOOGL' || h.symbol === '0700.HK');
  if (hasCrcl && hasTech && us10yVal !== null && us10yVal >= 4.5) {
    advice.push({
      id: 'fx-rate',
      tone: 'sky',
      badge: '利率对冲',
      title: `币种分布：美元 ${currencySplit.usdPct.toFixed(0)}% · 港币 ${currencySplit.hkdPct.toFixed(0)}% · 人民币 ${currencySplit.cnyPct.toFixed(0)}%`,
      detail: `当前 10Y 美债 ${us10yVal.toFixed(2)}% 处于高位，虽压制科技股估值分母，但有利于 CRCL 储备利息收入；组合在利率与币种维度具备天然对冲缓冲。`,
    });
  } else {
    advice.push({
      id: 'fx-rate',
      tone: 'sky',
      badge: '币种结构',
      title: `资产币种：美元 ${currencySplit.usdPct.toFixed(0)}% · 港币 ${currencySplit.hkdPct.toFixed(0)}% · 人民币 ${currencySplit.cnyPct.toFixed(0)}%`,
      detail: `当前参考汇率 1 USD = ${fx.usdToCny.toFixed(2)} CNY / ${fx.usdToHkd.toFixed(2)} HKD，跨币种分散有助于降低单一汇率波动冲击。`,
    });
  }

  return {
    displayCurrency,
    totalNetWorth: fromUsd(totalNetWorthUsd, displayCurrency, fx),
    altCurrencyNetWorth: fromUsd(totalNetWorthUsd, altCurrency, fx),
    altCurrency,
    totalEquityValue: fromUsd(totalEquityUsd, displayCurrency, fx),
    totalCostValue: fromUsd(totalCostUsd, displayCurrency, fx),
    totalCapitalValue: fromUsd(totalCapitalUsd, displayCurrency, fx),
    totalCashValue: fromUsd(cashUsd, displayCurrency, fx),
    equityRatioPct,
    cashRatioPct,
    costEquityRatioPct,
    costCashRatioPct,
    totalUnrealizedPnl: fromUsd(totalPnlUsd, displayCurrency, fx),
    totalUnrealizedPnlPct,
    totalEquityPnlPct,
    totalDayPnl: fromUsd(totalDayPnlUsd, displayCurrency, fx),
    holdings,
    cashBreakdown,
    advice,
    currencySplit,
  };
}
