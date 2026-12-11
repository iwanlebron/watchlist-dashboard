// 纯函数计算模块：谐波加权估值、隐含 EPS 增速、PEG、ERP、技术指标与四维红绿灯评估

export function toFinite(val) {
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

export function round(val, digits = 2) {
  if (!Number.isFinite(val)) return null;
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

export function computeMedian(values) {
  const valid = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const mid = Math.floor(valid.length / 2);
  return valid.length % 2 === 0 ? (valid[mid - 1] + valid[mid]) / 2 : valid[mid];
}

export function computeHarmonicWeightedPE(items, weightKey, peKey) {
  let totalWeightAll = 0;
  let coveredWeight = 0;
  let sumWeightedInvPe = 0;
  let coveredCount = 0;

  for (const item of items) {
    const w = item[weightKey];
    if (Number.isFinite(w) && w > 0) {
      totalWeightAll += w;
    }
    const pe = item[peKey];
    if (Number.isFinite(w) && w > 0 && Number.isFinite(pe) && pe > 0 && pe < 300) {
      coveredWeight += w;
      sumWeightedInvPe += w / pe;
      coveredCount += 1;
    }
  }

  if (coveredWeight <= 0 || sumWeightedInvPe <= 0) {
    return {
      value: null,
      coveredCount,
      totalCount: items.length,
      coveredWeightPct: null,
    };
  }

  return {
    value: coveredWeight / sumWeightedInvPe,
    coveredCount,
    totalCount: items.length,
    coveredWeightPct: totalWeightAll > 0 ? (coveredWeight / totalWeightAll) * 100 : null,
  };
}

export function computeEqualHarmonicPE(items, peKey) {
  let count = 0;
  let sumInvPe = 0;
  for (const item of items) {
    const pe = item[peKey];
    if (Number.isFinite(pe) && pe > 0 && pe < 300) {
      count += 1;
      sumInvPe += 1 / pe;
    }
  }
  return count > 0 && sumInvPe > 0 ? count / sumInvPe : null;
}

export function computeImpliedGrowthAndPeg(items, weightKey, weightedForwardPE) {
  let sumW = 0;
  let sumTrailingInv = 0;
  let sumForwardInv = 0;
  let commonCount = 0;

  for (const item of items) {
    const w = item[weightKey];
    const tPe = item.trailingPE;
    const fPe = item.forwardPE;
    if (
      Number.isFinite(w) &&
      w > 0 &&
      Number.isFinite(tPe) &&
      tPe > 0 &&
      tPe < 300 &&
      Number.isFinite(fPe) &&
      fPe > 0 &&
      fPe < 300
    ) {
      sumW += w;
      sumTrailingInv += w / tPe;
      sumForwardInv += w / fPe;
      commonCount += 1;
    }
  }

  if (sumW <= 0 || sumTrailingInv <= 0 || sumForwardInv <= 0) {
    return { impliedEpsGrowthPct: null, peg: null, commonCount };
  }

  const trailingEy = sumTrailingInv / sumW;
  const forwardEy = sumForwardInv / sumW;
  const impliedEpsGrowthPct = (forwardEy / trailingEy - 1) * 100;
  const peg =
    Number.isFinite(weightedForwardPE) && impliedEpsGrowthPct > 0
      ? weightedForwardPE / impliedEpsGrowthPct
      : null;

  return { impliedEpsGrowthPct, peg, commonCount };
}

export function computePeDistribution(items) {
  const buckets = [
    { label: "<15x", min: 0, max: 15, count: 0, weightPct: 0 },
    { label: "15-20x", min: 15, max: 20, count: 0, weightPct: 0 },
    { label: "20-25x", min: 20, max: 25, count: 0, weightPct: 0 },
    { label: "25-30x", min: 25, max: 30, count: 0, weightPct: 0 },
    { label: "30-40x", min: 30, max: 40, count: 0, weightPct: 0 },
    { label: ">40x", min: 40, max: Infinity, count: 0, weightPct: 0 },
  ];

  for (const item of items) {
    const pe = item.forwardPE;
    const w = Number.isFinite(item.mcapWeightPct)
      ? item.mcapWeightPct
      : Number.isFinite(item.weightPct)
      ? item.weightPct
      : 0;
    if (!Number.isFinite(pe) || pe <= 0 || pe >= 300) continue;
    for (const b of buckets) {
      if (pe >= b.min && pe < b.max) {
        b.count += 1;
        b.weightPct += w;
        break;
      }
    }
  }

  return buckets.map((b) => ({
    label: b.label,
    count: b.count,
    weightPct: round(b.weightPct, 2) ?? 0,
  }));
}

export function computeSeriesStats(series, quoteMeta = {}) {
  if (!Array.isArray(series) || series.length === 0) {
    return {
      latestPrice: toFinite(quoteMeta.regularMarketPrice),
      changePct: toFinite(quoteMeta.regularMarketChangePercent),
      ma200: null,
      aboveMa200Pct: null,
      high52w: toFinite(quoteMeta.fiftyTwoWeekHigh),
      low52w: toFinite(quoteMeta.fiftyTwoWeekLow),
      drawdownFrom52wHighPct: null,
      ytdPct: null,
      enriched: [],
    };
  }

  const enriched = [];
  let sum200 = 0;

  for (let i = 0; i < series.length; i++) {
    const c = series[i].close;
    sum200 += c;
    if (i >= 200) {
      sum200 -= series[i - 200].close;
    }
    const ma200 = i >= 199 ? sum200 / 200 : null;

    // 滚动 252 个交易日高点回撤
    const start252 = Math.max(0, i - 251);
    let max252 = -Infinity;
    for (let j = start252; j <= i; j++) {
      if (series[j].close > max252) max252 = series[j].close;
    }
    const drawdownPct = max252 > 0 ? ((c - max252) / max252) * 100 : 0;

    enriched.push({
      date: series[i].date,
      close: c,
      ma200,
      drawdownPct,
    });
  }

  const last = enriched[enriched.length - 1];
  const prev = enriched.length >= 2 ? enriched[enriched.length - 2] : null;
  const latestPrice = toFinite(quoteMeta.regularMarketPrice) ?? last.close;
  const changePct =
    toFinite(quoteMeta.regularMarketChangePercent) ??
    (prev && prev.close > 0 ? ((latestPrice - prev.close) / prev.close) * 100 : null);

  // 52 周高点优先取行情元数据中的真实盘中/收盘最高与序列 252 日最高之较大者
  const trailing252 = enriched.slice(-252);
  let series52wHigh = -Infinity;
  let series52wLow = Infinity;
  for (const p of trailing252) {
    if (p.close > series52wHigh) series52wHigh = p.close;
    if (p.close < series52wLow) series52wLow = p.close;
  }

  const high52w = Math.max(
    toFinite(quoteMeta.fiftyTwoWeekHigh) ?? -Infinity,
    Number.isFinite(series52wHigh) ? series52wHigh : -Infinity
  );
  const resolvedHigh52w = Number.isFinite(high52w) && high52w > 0 ? high52w : null;
  const resolvedLow52w =
    toFinite(quoteMeta.fiftyTwoWeekLow) ?? (Number.isFinite(series52wLow) ? series52wLow : null);

  const drawdownFrom52wHighPct =
    resolvedHigh52w && latestPrice ? ((latestPrice - resolvedHigh52w) / resolvedHigh52w) * 100 : null;

  const aboveMa200Pct =
    last.ma200 && latestPrice ? ((latestPrice - last.ma200) / last.ma200) * 100 : null;

  // 计算 YTD（以上一年度最后一个交易日收盘价为基准）
  const currentYear = last.date.slice(0, 4);
  let prevYearClose = null;
  for (let i = enriched.length - 1; i >= 0; i--) {
    if (enriched[i].date.slice(0, 4) < currentYear) {
      prevYearClose = enriched[i].close;
      break;
    }
  }
  const ytdBase = prevYearClose ?? enriched.find((p) => p.date.startsWith(currentYear))?.close ?? null;
  const ytdPct = ytdBase && latestPrice ? ((latestPrice - ytdBase) / ytdBase) * 100 : null;

  return {
    latestPrice: round(latestPrice, 2),
    changePct: round(changePct, 2),
    ma200: round(last.ma200, 2),
    aboveMa200Pct: round(aboveMa200Pct, 2),
    high52w: round(resolvedHigh52w, 2),
    low52w: round(resolvedLow52w, 2),
    drawdownFrom52wHighPct: round(drawdownFrom52wHighPct, 2),
    ytdPct: round(ytdPct, 2),
    enriched,
  };
}

export function buildAlignedCharts({
  ndxEnriched,
  qqqSeries,
  qqqeSeries,
  spySeries,
  vxnSeries,
  dgs10Series,
  dfii10Series,
}) {
  const toMap = (arr) => {
    const m = new Map();
    for (const item of arr || []) {
      m.set(item.date, item.close ?? item.value);
    }
    return m;
  };

  const qqqMap = toMap(qqqSeries);
  const qqqeMap = toMap(qqqeSeries);
  const spyMap = toMap(spySeries);
  const vxnMap = toMap(vxnSeries);
  const dgs10Map = toMap(dgs10Series);
  const dfii10Map = toMap(dfii10Series);

  const priceAndMa = [];
  const relativePerformance = [];
  const ratesAndVxn = [];

  let lastDgs10 = null;
  let lastDfii10 = null;
  let lastVxn = null;

  // 若 FRED 序列早于 NDX 起点已有值，先取最近初始值用于前向填充
  const baseDates = (ndxEnriched || []).map((p) => p.date);
  const firstDate = baseDates[0] ?? "0000-00-00";
  for (const r of dgs10Series || []) {
    if (r.date <= firstDate) lastDgs10 = r.value;
    else break;
  }
  for (const r of dfii10Series || []) {
    if (r.date <= firstDate) lastDfii10 = r.value;
    else break;
  }

  for (const pt of ndxEnriched || []) {
    const { date, close, ma200, drawdownPct } = pt;
    const qqq = qqqMap.get(date) ?? null;
    const qqqe = qqqeMap.get(date) ?? null;
    const spy = spyMap.get(date) ?? null;

    priceAndMa.push({
      date,
      ndx: round(close, 2),
      ma200: round(ma200, 2),
      qqq: round(qqq, 2),
      drawdownPct: round(drawdownPct, 2),
    });

    if (qqq !== null && qqqe !== null && spy !== null) {
      relativePerformance.push({
        date,
        qqq: round(qqq, 2),
        qqqe: round(qqqe, 2),
        spy: round(spy, 2),
      });
    }

    if (dgs10Map.has(date)) lastDgs10 = dgs10Map.get(date);
    if (dfii10Map.has(date)) lastDfii10 = dfii10Map.get(date);
    if (vxnMap.has(date)) lastVxn = vxnMap.get(date);

    if (lastDgs10 !== null || lastDfii10 !== null || lastVxn !== null) {
      ratesAndVxn.push({
        date,
        us10y: round(lastDgs10, 2),
        tips10y: round(lastDfii10, 2),
        vxn: round(lastVxn, 2),
      });
    }
  }

  return { priceAndMa, relativePerformance, ratesAndVxn };
}

export function evaluateSignals(summary) {
  const fPe = summary.weightedForwardPE;
  const aggCapexToOcf = summary.topHoldingsAgg?.capexToOcfPct;
  const aggFcfYield = summary.topHoldingsAgg?.fcfYieldPct;
  const peg = summary.indexPeg;
  const impliedGrowth = summary.impliedEpsGrowthPct;
  const erp = summary.erpNominalPct;
  const us10y = summary.us10yYield;
  const tips10y = summary.tips10yYield;
  const qqqYtd = summary.qqq?.ytdPct;
  const qqqeYtd = summary.qqqe?.ytdPct;
  const top10Weight = summary.top10WeightPct;
  const drawdown = summary.qqq?.drawdownFrom52wHighPct ?? summary.ndx?.drawdownFrom52wHighPct;

  // 1. 绝对估值与现金流
  let valStatus = "amber";
  let valBadge = "中性观察";
  let valSummary = "Forward P/E 数据不足，建议结合成分股清单复核。";
  if (Number.isFinite(fPe)) {
    if (fPe <= 22) {
      valStatus = "green";
      valBadge = "估值回落至合理/偏低区";
      valSummary = `加权 Forward P/E 为 ${fPe.toFixed(2)}x，已明显低于近年约 24x 中枢`;
    } else if (fPe <= 27) {
      valStatus = "amber";
      valBadge = "估值处于历史中高位";
      valSummary = `加权 Forward P/E 为 ${fPe.toFixed(2)}x，位于合理偏贵区间`;
    } else {
      valStatus = "red";
      valBadge = "估值明显偏贵";
      valSummary = `加权 Forward P/E 达 ${fPe.toFixed(2)}x，安全边际偏薄`;
    }
    if (Number.isFinite(aggCapexToOcf) && aggCapexToOcf > 40) {
      valSummary += `；Top 12 资本开支占经营现金流比达 ${aggCapexToOcf.toFixed(1)}%，AI CapEx 正挤压 FCF（聚合 FCF Yield ${aggFcfYield?.toFixed(2) ?? "--"}%）`;
    } else if (Number.isFinite(aggFcfYield)) {
      valSummary += `；Top 12 聚合 FCF Yield 为 ${aggFcfYield.toFixed(2)}%`;
    }
  }

  // 2. 成长匹配与盈利质量
  let growthStatus = "amber";
  let growthBadge = "成长匹配中性";
  let growthSummary = "隐含盈利增速数据尚不完整。";
  if (Number.isFinite(peg) && Number.isFinite(impliedGrowth)) {
    if (peg <= 1.2 && impliedGrowth >= 12) {
      growthStatus = "green";
      growthBadge = "PEG 具备性价比";
      growthSummary = `隐含未来 12M EPS 增速约 ${impliedGrowth.toFixed(1)}%，对应指数 PEG 为 ${peg.toFixed(2)}，盈利增长支撑较强（注意一致预期容错率）`;
    } else if (peg <= 1.8 && impliedGrowth >= 8) {
      growthStatus = "amber";
      growthBadge = "增速与估值基本匹配";
      growthSummary = `隐含 EPS 增速约 ${impliedGrowth.toFixed(1)}%，PEG 为 ${peg.toFixed(2)}，需警惕高基数下增速边际放缓`;
    } else {
      growthStatus = "red";
      growthBadge = "成长溢价偏高 / 增速偏弱";
      growthSummary = `隐含 EPS 增速 ${impliedGrowth.toFixed(1)}%，PEG 达 ${peg.toFixed(2)}，盈利对估值的消化能力减弱`;
    }
  }

  // 3. 宏观利率与 ERP
  let macroStatus = "amber";
  let macroBadge = "利率中性约束";
  let macroSummary = "等待利率与 ERP 更新。";
  if (Number.isFinite(erp) && Number.isFinite(us10y)) {
    if (erp >= 1.5 && us10y < 4.2) {
      macroStatus = "green";
      macroBadge = "股债性价比友好";
      macroSummary = `名义 ERP 为 ${erp >= 0 ? "+" : ""}${erp.toFixed(2)}%，10Y 美债 ${us10y.toFixed(2)}%（TIPS ${tips10y?.toFixed(2) ?? "--"}%），利率环境不构成硬约束`;
    } else if (erp < 0.3 || us10y >= 4.75 || (Number.isFinite(tips10y) && tips10y >= 2.5)) {
      macroStatus = "red";
      macroBadge = "高利率明显压制 ERP";
      macroSummary = `10Y 美债 ${us10y.toFixed(2)}% / TIPS 实际利率 ${tips10y?.toFixed(2) ?? "--"}%，将 NDX 名义 ERP 压至 ${erp >= 0 ? "+" : ""}${erp.toFixed(2)}%，是当前估值扩张的核心阻力`;
    } else {
      macroStatus = "amber";
      macroBadge = "ERP 处于紧平衡";
      macroSummary = `名义 ERP 为 ${erp >= 0 ? "+" : ""}${erp.toFixed(2)}%，10Y 美债 ${us10y.toFixed(2)}%，对长久期科技股存在温和折现率压力`;
    }
  }

  // 4. 内部结构与拥挤度
  let structStatus = "amber";
  let structBadge = "结构分化观察";
  const spreadYtd =
    Number.isFinite(qqqeYtd) && Number.isFinite(qqqYtd) ? qqqeYtd - qqqYtd : null;
  let structSummary = `Top 10 权重占 ${top10Weight?.toFixed(1) ?? "--"}%`;
  if (Number.isFinite(spreadYtd) && Number.isFinite(top10Weight)) {
    if (top10Weight > 52 && spreadYtd < -8) {
      structStatus = "red";
      structBadge = "头部高度抱团 / 广度恶化";
      structSummary = `Top 10 集中度高达 ${top10Weight.toFixed(1)}%，且等权 QQQE 年内大幅跑输 QQQ（${spreadYtd.toFixed(1)}pct），警惕巨头拥挤踩踏`;
    } else if (spreadYtd >= -2 && top10Weight <= 52) {
      structStatus = "green";
      structBadge = "健康轮动 / 拥挤度可控";
      structSummary = `Top 10 权重占比 ${top10Weight.toFixed(1)}%，等权 QQQE 年内相对 QQQ ${spreadYtd >= 0 ? "跑赢" : "仅小幅落后"} ${Math.abs(spreadYtd).toFixed(1)}pct，市场广度较健康`;
    } else {
      structStatus = "amber";
      structBadge = "头部权重仍偏集中";
      structSummary = `Top 10 权重占比 ${top10Weight.toFixed(1)}%，等权 QQQE 相对 QQQ 差值为 ${spreadYtd >= 0 ? "+" : ""}${spreadYtd.toFixed(1)}pct，需持续跟踪二三梯队承接力`;
    }
  }

  // 综合研判
  let headline = "均衡震荡期：保持目标权重，按纪律执行再平衡";
  let actionTag = "HOLD / REBALANCE";
  let actionAdvice =
    "当前四维信号呈中性混合格局，适合维持核心仓位并通过定期/阈值再平衡控制偏离。";

  if (valStatus === "green" && macroStatus === "red") {
    headline = "估值已具吸引力，但高利率与 ERP 偏低限制估值上限";
    actionTag = "不建议恐慌止盈 · 观察左侧分批";
    actionAdvice =
      Number.isFinite(drawdown) && drawdown <= -10
        ? `当前已自 52 周高点回撤 ${Math.abs(drawdown).toFixed(1)}%，绝对估值压低但被无风险利率压制；此时卖出易卖在估值收缩中后段。无杠杆长线可等待 10Y 美债回落信号分批接回，带杠杆仓位注意控风险。`
        : "绝对估值已回落至偏低区，但无风险利率高企使 ERP 接近零轴，短期以震荡消化为主，等待利率拐点释放弹性。";
  } else if (valStatus === "red" && macroStatus === "red") {
    headline = "高估值叠加高利率：风险回报比偏弱，优先防守与局部止盈";
    actionTag = "偏谨慎 · 建议兑现部分机动仓";
    actionAdvice =
      "绝对倍数偏贵且 ERP 被美债利率严重挤压，对业绩或流动性利空极为敏感；建议把超配部分通过再平衡落袋为安。";
  } else if (valStatus === "green" && growthStatus === "green" && macroStatus !== "red") {
    headline = "估值、成长与利率共振友好：典型中长期配置窗口";
    actionTag = "积极配置 · 持有并逢跌加仓";
    actionAdvice =
      "Forward P/E 合理、PEG 具备优势且利率环境配合，核心底仓应坚定持有以吃满科技复利。";
  } else if (valStatus === "red" && growthStatus !== "red") {
    headline = "景气驱动的高估值：避免清仓踏空，采用阈值再平衡止盈";
    actionTag = "底仓不动 · 超配部分分批再平衡";
    actionAdvice =
      "高估值由高盈利增速部分支撑，轻易清仓易踏空主升浪；建议保留核心底仓，仅对超出目标比例的涨幅做再平衡止盈。";
  }

  return {
    overall: {
      headline,
      actionTag,
      actionAdvice,
    },
    dimensions: [
      {
        key: "valuation",
        title: "绝对估值与现金流",
        status: valStatus,
        badge: valBadge,
        metricLabel: "Weighted Forward P/E",
        metricValue: Number.isFinite(fPe) ? `${fPe.toFixed(2)}x` : "--",
        summary: valSummary,
      },
      {
        key: "growth",
        title: "成长性与盈利质量",
        status: growthStatus,
        badge: growthBadge,
        metricLabel: "Index PEG / 隐含增速",
        metricValue:
          Number.isFinite(peg) && Number.isFinite(impliedGrowth)
            ? `${peg.toFixed(2)} · +${impliedGrowth.toFixed(1)}%`
            : "--",
        summary: growthSummary,
      },
      {
        key: "macro",
        title: "宏观利率与 ERP",
        status: macroStatus,
        badge: macroBadge,
        metricLabel: "名义 ERP (1/PE - US10Y)",
        metricValue: Number.isFinite(erp) ? `${erp >= 0 ? "+" : ""}${erp.toFixed(2)}%` : "--",
        summary: macroSummary,
      },
      {
        key: "structure",
        title: "内部结构与拥挤度",
        status: structStatus,
        badge: structBadge,
        metricLabel: "Top 10 权重 / 等权超额",
        metricValue:
          Number.isFinite(top10Weight) && Number.isFinite(spreadYtd)
            ? `${top10Weight.toFixed(1)}% · ${spreadYtd >= 0 ? "+" : ""}${spreadYtd.toFixed(1)}pct`
            : "--",
        summary: structSummary,
      },
    ],
  };
}
