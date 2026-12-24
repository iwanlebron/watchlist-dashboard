import type {
  OhlcvBar,
  PriceZone,
  TechnicalIndicators,
  TradingSignalResult,
  ValuationRating,
  ValuationResult,
  ZoneId,
} from "@circle/types/crcl";

function computeSmaSeries(values: number[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) {
      sum -= values[i - period];
    }
    if (i >= period - 1) {
      result.push(Number((sum / period).toFixed(2)));
    } else {
      result.push(null);
    }
  }
  return result;
}

function computeRsiSeries(values: number[], period: number = 14): (number | null)[] {
  const result: (number | null)[] = new Array(values.length).fill(null);
  if (values.length <= period) return result;

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += -diff;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  result[period] =
    avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(1));

  for (let i = period + 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    result[i] =
      avgLoss === 0 ? 100 : Number((100 - 100 / (1 + avgGain / avgLoss)).toFixed(1));
  }

  return result;
}

export function computeTechnicals(
  bars: OhlcvBar[],
  fiftyTwoWeekLow: number,
  fiftyTwoWeekHigh: number
): TechnicalIndicators {
  const closes = bars.map((b) => b.close);
  const ma20Series = computeSmaSeries(closes, 20);
  const ma50Series = computeSmaSeries(closes, 50);
  const ma120Series = computeSmaSeries(closes, 120);
  const rsiSeries = computeRsiSeries(closes, 14);

  const lastIdx = closes.length - 1;
  const ma20 = lastIdx >= 0 ? ma20Series[lastIdx] : null;
  const ma50 = lastIdx >= 0 ? ma50Series[lastIdx] : null;
  const ma120 = lastIdx >= 0 ? ma120Series[lastIdx] : null;
  const rsi14 = lastIdx >= 0 ? rsiSeries[lastIdx] : null;

  // Bollinger Bands (20, 2)
  let bbUpper: number | null = null;
  let bbMid: number | null = null;
  let bbLower: number | null = null;
  if (closes.length >= 20 && ma20 !== null) {
    const slice = closes.slice(-20);
    const variance =
      slice.reduce((acc, v) => acc + Math.pow(v - ma20, 2), 0) / slice.length;
    const sd = Math.sqrt(variance);
    bbMid = ma20;
    bbUpper = Number((ma20 + 2 * sd).toFixed(2));
    bbLower = Number((ma20 - 2 * sd).toFixed(2));
  }

  // ATR14
  let atr14: number | null = null;
  if (bars.length >= 15) {
    const trs: number[] = [];
    for (let i = bars.length - 14; i < bars.length; i++) {
      const curr = bars[i];
      const prevClose = bars[i - 1].close;
      const tr = Math.max(
        curr.high - curr.low,
        Math.abs(curr.high - prevClose),
        Math.abs(curr.low - prevClose)
      );
      trs.push(tr);
    }
    atr14 = Number((trs.reduce((a, b) => a + b, 0) / trs.length).toFixed(2));
  }

  const recent60 = bars.slice(-60);
  const support60d =
    recent60.length > 0
      ? Math.min(...recent60.map((b) => b.low))
      : fiftyTwoWeekLow;
  const resistance60d =
    recent60.length > 0
      ? Math.max(...recent60.map((b) => b.high))
      : fiftyTwoWeekHigh;

  const latestClose = closes[lastIdx] ?? fiftyTwoWeekLow;
  const range = Math.max(0.01, fiftyTwoWeekHigh - fiftyTwoWeekLow);
  const week52PositionPct = Math.max(
    0,
    Math.min(100, ((latestClose - fiftyTwoWeekLow) / range) * 100)
  );

  return {
    ma20,
    ma50,
    ma120,
    rsi14,
    bbUpper,
    bbMid,
    bbLower,
    atr14,
    support60d,
    resistance60d,
    week52PositionPct,
    ma20Series,
    ma50Series,
    rsiSeries,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function evaluateTradingSignals(
  currentPrice: number,
  valuation: ValuationResult,
  tech: TechnicalIndicators,
  fiftyTwoWeekLow: number,
  usdc30dChangePct: number
): TradingSignalResult {
  const fair = Math.max(1, valuation.fairValue);
  const deviationPct = ((currentPrice - fair) / fair) * 100;
  const marginOfSafetyPct = ((fair - currentPrice) / fair) * 100;
  const upsideToFairPct =
    currentPrice > 0 ? ((fair - currentPrice) / currentPrice) * 100 : 0;

  let rating: ValuationRating;
  let ratingLabel: string;
  let ratingBadgeClass: string;

  if (deviationPct <= -25) {
    rating = "deep_undervalued";
    ratingLabel = "显著低估";
    ratingBadgeClass = "bg-emerald-500/20 text-emerald-300 border-emerald-400/40";
  } else if (deviationPct <= -10) {
    rating = "undervalued";
    ratingLabel = "温和低估";
    ratingBadgeClass = "bg-teal-500/20 text-teal-300 border-teal-400/40";
  } else if (deviationPct < 15) {
    rating = "fair";
    ratingLabel = "估值合理";
    ratingBadgeClass = "bg-amber-500/20 text-amber-300 border-amber-400/40";
  } else if (deviationPct < 35) {
    rating = "overvalued";
    ratingLabel = "温和高估";
    ratingBadgeClass = "bg-orange-500/20 text-orange-300 border-orange-400/40";
  } else {
    rating = "extreme_overvalued";
    ratingLabel = "显著高估";
    ratingBadgeClass = "bg-rose-500/20 text-rose-300 border-rose-400/40";
  }

  // Construct 5 action price zones anchored to fairValue and validated with technical pivots
  const strongBuyLow = round2(Math.min(fair * 0.68, Math.max(fair * 0.58, fiftyTwoWeekLow * 0.96)));
  const strongBuyHigh = round2(fair * 0.8);
  const buyLow = strongBuyHigh;
  const buyHigh = round2(fair * 0.9);
  const holdLow = buyHigh;
  const holdHigh = round2(fair * 1.15);
  const trimLow = holdHigh;
  const trimHigh = round2(fair * 1.35);
  const sellLow = trimHigh;

  const dist = (target: number) =>
    currentPrice > 0 ? ((target - currentPrice) / currentPrice) * 100 : 0;

  const zones: PriceZone[] = [
    {
      id: "strong_buy",
      label: "左侧强买区",
      shortLabel: "强买区",
      actionHint: "重仓或加速定投，要求安全边际 ≥ 20%",
      low: strongBuyLow,
      high: strongBuyHigh,
      midpoint: round2((strongBuyLow + strongBuyHigh) / 2),
      distancePct: dist(strongBuyHigh),
      color: "#10b981",
      bgClass: "bg-emerald-500/15",
      borderClass: "border-emerald-500/35",
      textClass: "text-emerald-300",
    },
    {
      id: "buy",
      label: "分批建仓区",
      shortLabel: "建仓区",
      actionHint: "折价 10%–20%，结合 RSI 超卖企稳分批吸筹",
      low: buyLow,
      high: buyHigh,
      midpoint: round2((buyLow + buyHigh) / 2),
      distancePct: dist(buyHigh),
      color: "#14b8a6",
      bgClass: "bg-teal-500/15",
      borderClass: "border-teal-500/35",
      textClass: "text-teal-300",
    },
    {
      id: "hold",
      label: "合理持有区",
      shortLabel: "持有区",
      actionHint: "围绕公允中枢波动，持有观望，等待财报/USDC催化",
      low: holdLow,
      high: holdHigh,
      midpoint: round2(fair),
      distancePct: dist(fair),
      color: "#f59e0b",
      bgClass: "bg-amber-500/15",
      borderClass: "border-amber-500/35",
      textClass: "text-amber-300",
    },
    {
      id: "trim",
      label: "分批止盈区",
      shortLabel: "止盈区",
      actionHint: "溢价 15%–35%，可兑现部分盈利并上移保护止盈",
      low: trimLow,
      high: trimHigh,
      midpoint: round2((trimLow + trimHigh) / 2),
      distancePct: dist(trimLow),
      color: "#f97316",
      bgClass: "bg-orange-500/15",
      borderClass: "border-orange-500/35",
      textClass: "text-orange-300",
    },
    {
      id: "sell",
      label: "高估卖出区",
      shortLabel: "卖出区",
      actionHint: "溢价 ≥ 35%，预期已透支未来增速，建议减仓回避回撤",
      low: sellLow,
      high: null,
      midpoint: round2(sellLow * 1.1),
      distancePct: dist(sellLow),
      color: "#f43f5e",
      bgClass: "bg-rose-500/15",
      borderClass: "border-rose-500/35",
      textClass: "text-rose-300",
    },
  ];

  let currentZoneId: ZoneId = "hold";
  if (currentPrice <= strongBuyHigh) currentZoneId = "strong_buy";
  else if (currentPrice <= buyHigh) currentZoneId = "buy";
  else if (currentPrice <= holdHigh) currentZoneId = "hold";
  else if (currentPrice <= trimHigh) currentZoneId = "trim";
  else currentZoneId = "sell";

  const currentZone = zones.find((z) => z.id === currentZoneId) ?? zones[2];

  // Invalidation / Risk stop reference
  const invalidationPrice = round2(
    Math.min(fiftyTwoWeekLow * 0.94, strongBuyLow * 0.92)
  );
  const invalidationReason =
    "若放量跌破近52周关键支撑位且伴随 USDC 30日持续净销毁 > 5% 或 SOFR 跌破 3.0%，则需重估安全边际。";

  // Multi-factor scores (0-100)
  const fundamentalScore = Math.max(
    10,
    Math.min(95, Math.round(55 - deviationPct * 0.9))
  );
  let techScore = 50;
  if (tech.rsi14 !== null) {
    if (tech.rsi14 < 32) techScore += 18; // contrarian oversold rebound opportunity
    else if (tech.rsi14 > 70) techScore -= 15;
  }
  if (tech.ma20 !== null) {
    techScore += currentPrice >= tech.ma20 ? 12 : -8;
  }
  if (tech.ma50 !== null) {
    techScore += currentPrice >= tech.ma50 ? 10 : -10;
  }
  techScore = Math.max(10, Math.min(95, Math.round(techScore)));

  const onchainScore = Math.max(
    15,
    Math.min(95, Math.round(62 + usdc30dChangePct * 2.5))
  );
  const compositeScore = Math.round(
    fundamentalScore * 0.5 + techScore * 0.25 + onchainScore * 0.25
  );

  let headlineVerdict = "";
  let actionPlan = "";

  if (currentZoneId === "strong_buy") {
    headlineVerdict = `当前股价 $${currentPrice.toFixed(2)} 处于【${ratingLabel}】区域，较公允价值 $${fair.toFixed(2)} 折价 ${Math.abs(deviationPct).toFixed(1)}%。`;
    actionPlan = `已进入左侧强买区（$${strongBuyLow.toFixed(2)}–$${strongBuyHigh.toFixed(2)}）。若结合 RSI14 (${tech.rsi14 ?? "--"}) 低位企稳或出现放量阳线站回 MA20 ($${tech.ma20?.toFixed(2) ?? "--"})，可分 2–3 批建立底仓，风控参考 $${invalidationPrice.toFixed(2)}。`;
  } else if (currentZoneId === "buy") {
    headlineVerdict = `当前股价 $${currentPrice.toFixed(2)} 处于【${ratingLabel}】区域，安全边际 ${marginOfSafetyPct.toFixed(1)}%。`;
    actionPlan = `处于分批建仓区间（$${buyLow.toFixed(2)}–$${buyHigh.toFixed(2)}）。建议逢回踩企稳分批介入，若进一步下探 $${strongBuyHigh.toFixed(2)} 以下可加大配置。`;
  } else if (currentZoneId === "hold") {
    headlineVerdict = `当前股价 $${currentPrice.toFixed(2)} 接近公允价值中枢 $${fair.toFixed(2)}（偏离 ${deviationPct >= 0 ? "+" : ""}${deviationPct.toFixed(1)}%）。`;
    actionPlan = `赔率中性，适合底仓持有。新资金建议耐心等待回撤至 $${buyHigh.toFixed(2)} 以下再出手，上方关注 $${trimLow.toFixed(2)} 止盈触发位。`;
  } else if (currentZoneId === "trim") {
    headlineVerdict = `当前股价 $${currentPrice.toFixed(2)} 处于【${ratingLabel}】区域，已高出公允价值 ${deviationPct.toFixed(1)}%。`;
    actionPlan = `价格进入分批止盈区（$${trimLow.toFixed(2)}–$${trimHigh.toFixed(2)}），建议逐步锁定利润，保留小仓位博弈 CPN/Arc 第二曲线超预期。`;
  } else {
    headlineVerdict = `当前股价 $${currentPrice.toFixed(2)} 处于【${ratingLabel}】区域，溢价达 +${deviationPct.toFixed(1)}%。`;
    actionPlan = `估值明显透支未来 USDC 扩容预期，建议逢高减仓/对冲，等待估值回归至 $${holdHigh.toFixed(2)} 附近再行评估。`;
  }

  return {
    rating,
    ratingLabel,
    ratingBadgeClass,
    deviationPct,
    marginOfSafetyPct,
    upsideToFairPct,
    currentZoneId,
    currentZoneLabel: currentZone.label,
    zones,
    invalidationPrice,
    invalidationReason,
    scores: {
      fundamental: fundamentalScore,
      technical: techScore,
      onchain: onchainScore,
      composite: compositeScore,
    },
    headlineVerdict,
    actionPlan,
  };
}
