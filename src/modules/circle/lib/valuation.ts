import {
  CORPORATE_CASH_B,
  DEFAULT_SOFR_TO_RRR_SPREAD_BPS,
  DILUTED_SHARES_M,
  HISTORICAL_QUARTERS,
} from "@circle/data/crcl-baseline";
import type {
  NowcastResult,
  ScenarioPreset,
  ValuationInputs,
  ValuationResult,
} from "@circle/types/crcl";

export const DEFAULT_SCENARIOS: Record<
  Exclude<ScenarioPreset, "custom">,
  { label: string; desc: string; inputs: ValuationInputs }
> = {
  bear: {
    label: "保守 Bear",
    desc: "美联储持续降息至 2.75% 附近、USDC 增长停滞、分润维持高位",
    inputs: {
      usdcAvgB: 65,
      rrrPct: 2.75,
      coreRldcMarginPct: 36.5,
      recurringNonInterestM: 110,
      annualOpexM: 580,
      targetEvEbitda: 15,
      targetEvRldc: 7.5,
      sotpCoreMultiple: 13.5,
      sotpGrowthMultiple: 8,
      cpnTpvB: 30,
      netCashB: CORPORATE_CASH_B,
      arcAndCorpOptionB: 0.7,
      dilutedSharesM: DILUTED_SHARES_M,
    },
  },
  base: {
    label: "中性 Base",
    desc: "利率温和回落至 3.35%、USDC 稳步回到 $80B、CPN 与自有平台放量",
    inputs: {
      usdcAvgB: 80,
      rrrPct: 3.35,
      coreRldcMarginPct: 39.5,
      recurringNonInterestM: 160,
      annualOpexM: 560,
      targetEvEbitda: 20,
      targetEvRldc: 10.5,
      sotpCoreMultiple: 17.5,
      sotpGrowthMultiple: 11.5,
      cpnTpvB: 55,
      netCashB: CORPORATE_CASH_B,
      arcAndCorpOptionB: 1.25,
      dilutedSharesM: DILUTED_SHARES_M,
    },
  },
  bull: {
    label: "乐观 Bull",
    desc: "合规与 CPN 跨境放量驱动 USDC 破 $110B、自有托管提升带动利润率扩张",
    inputs: {
      usdcAvgB: 110,
      rrrPct: 3.55,
      coreRldcMarginPct: 43.0,
      recurringNonInterestM: 280,
      annualOpexM: 600,
      targetEvEbitda: 24,
      targetEvRldc: 13.5,
      sotpCoreMultiple: 21,
      sotpGrowthMultiple: 15,
      cpnTpvB: 95,
      netCashB: CORPORATE_CASH_B,
      arcAndCorpOptionB: 2.2,
      dilutedSharesM: DILUTED_SHARES_M,
    },
  },
};

export function calculateNowcast(
  qtdAvgUsdcB: number,
  currentSofrPct: number,
  spreadBps: number = DEFAULT_SOFR_TO_RRR_SPREAD_BPS,
  coreRldcMarginPct: number = 38.0,
  recurringOtherQtrM: number = 34
): NowcastResult {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth(); // 0-11
  const qIndex = Math.floor(month / 3);
  const qStart = new Date(Date.UTC(year, qIndex * 3, 1));
  const qEnd = new Date(Date.UTC(year, (qIndex + 1) * 3, 1));
  const totalDays = Math.max(
    90,
    Math.round((qEnd.getTime() - qStart.getTime()) / 86400000)
  );
  const daysElapsed = Math.max(
    1,
    Math.min(
      totalDays,
      Math.floor((now.getTime() - qStart.getTime()) / 86400000) + 1
    )
  );

  const fittedRrrPct = Math.max(0.25, currentSofrPct - spreadBps / 100);
  const projectedReserveIncomeM =
    qtdAvgUsdcB * 1000 * (fittedRrrPct / 100) * (totalDays / 365);
  const coreReserveRldcM = projectedReserveIncomeM * (coreRldcMarginPct / 100);
  const projectedCoreRldcM = coreReserveRldcM + recurringOtherQtrM * 0.85;
  const q3 = HISTORICAL_QUARTERS[HISTORICAL_QUARTERS.length - 1];
  const projectedRecurringEbitdaM = projectedCoreRldcM - q3.adjOpexM;

  return {
    quarterLabel: `Q${qIndex + 1} ${year}`,
    daysElapsed,
    totalDays,
    qtdAvgUsdcB,
    fittedRrrPct,
    projectedReserveIncomeM,
    projectedRecurringOtherM: recurringOtherQtrM,
    projectedCoreRldcM,
    projectedRecurringEbitdaM,
    annualizedReserveIncomeB: (projectedReserveIncomeM * 4) / 1000,
    vsQ3ReserveDeltaPct:
      ((projectedReserveIncomeM - q3.reserveIncomeM) / q3.reserveIncomeM) * 100,
    vsQ3UsdcDeltaPct: ((qtdAvgUsdcB - q3.avgUsdcB) / q3.avgUsdcB) * 100,
  };
}

function computeSingleScenario(
  inputs: ValuationInputs,
  currentPrice: number
): Omit<ValuationResult, "bearFairValue" | "bullFairValue"> {
  const shares = Math.max(1, inputs.dilutedSharesM);

  // Reserve & recurring revenue in $M
  const annualReserveIncomeM = inputs.usdcAvgB * 1000 * (inputs.rrrPct / 100);
  const annualRecurringOtherM = inputs.recurringNonInterestM;
  const annualTotalRecurringRevM = annualReserveIncomeM + annualRecurringOtherM;

  // Core RLDC = Reserve Income * coreRldcMargin% + recurring non-interest * 85% gross margin
  const coreReserveRldcM =
    annualReserveIncomeM * (inputs.coreRldcMarginPct / 100);
  const otherGrossProfitM = annualRecurringOtherM * 0.85;
  const annualForwardRldcM = coreReserveRldcM + otherGrossProfitM;
  const annualDistributionCostM = Math.max(
    0,
    annualTotalRecurringRevM - annualForwardRldcM
  );
  const annualRecurringEbitdaM = annualForwardRldcM - inputs.annualOpexM;

  // Model A: Recurring Adjusted EBITDA multiple
  const recurringEbitdaB = Math.max(0, annualRecurringEbitdaM / 1000);
  const modelAEvB = recurringEbitdaB * inputs.targetEvEbitda;
  const modelAPerShare = ((modelAEvB + inputs.netCashB) * 1000) / shares;

  // Model B: Sum-of-the-Parts (SOTP)
  // Core reserve EBITDA absorbs ~80% of fixed OpEx; growth/CPN segment absorbs ~20%
  const coreSegmentEbitdaB = Math.max(
    0,
    (coreReserveRldcM - inputs.annualOpexM * 0.8) / 1000
  );
  const coreEvB = coreSegmentEbitdaB * inputs.sotpCoreMultiple;
  // Payment/Infra segment: recurring other revenue + CPN take-rate proxy ($300k/B TPV)
  const cpnMonetizationB = inputs.cpnTpvB * 0.0003 * 12;
  const growthEvB =
    (annualRecurringOtherM / 1000) * inputs.sotpGrowthMultiple +
    cpnMonetizationB;
  const cashAndOptionB = inputs.netCashB + inputs.arcAndCorpOptionB;
  const modelBEvB = coreEvB + growthEvB;
  const modelBPerShare = ((modelBEvB + cashAndOptionB) * 1000) / shares;

  // Model C: EV / Forward RLDC
  const forwardRldcB = Math.max(0, annualForwardRldcM / 1000);
  const modelCEvB = forwardRldcB * inputs.targetEvRldc;
  const modelCPerShare = ((modelCEvB + inputs.netCashB) * 1000) / shares;

  // Weighted composite fair value
  const fairValue =
    0.45 * modelAPerShare + 0.35 * modelBPerShare + 0.2 * modelCPerShare;

  // Model D: Reverse Valuation (what USDC supply is priced in at currentPrice?)
  const currentMarketCapB = (currentPrice * shares) / 1000;
  const impliedEvB = Math.max(0, currentMarketCapB - inputs.netCashB);
  const requiredEbitdaM = (impliedEvB / Math.max(1, inputs.targetEvEbitda)) * 1000;
  const requiredCoreRldcM =
    requiredEbitdaM + inputs.annualOpexM - otherGrossProfitM;
  const denom = (inputs.rrrPct / 100) * (inputs.coreRldcMarginPct / 100);
  const impliedUsdcRequiredB =
    denom > 0 ? Math.max(0, requiredCoreRldcM / (denom * 1000)) : 0;
  const usdcGapPct =
    inputs.usdcAvgB > 0
      ? ((impliedUsdcRequiredB - inputs.usdcAvgB) / inputs.usdcAvgB) * 100
      : 0;
  const impliedCagr2yPct =
    inputs.usdcAvgB > 0 && impliedUsdcRequiredB > 0
      ? (Math.pow(impliedUsdcRequiredB / inputs.usdcAvgB, 0.5) - 1) * 100
      : 0;

  return {
    annualReserveIncomeM,
    annualRecurringOtherM,
    annualTotalRecurringRevM,
    annualDistributionCostM,
    annualForwardRldcM,
    annualRecurringEbitdaM,
    modelA: {
      name: "经常性 EV / Adj. EBITDA",
      impliedEvB: modelAEvB,
      perShare: modelAPerShare,
    },
    modelB: {
      name: "SOTP 分部加总法",
      coreEvB,
      growthEvB,
      cashAndOptionB,
      impliedEvB: modelBEvB + inputs.arcAndCorpOptionB,
      perShare: modelBPerShare,
    },
    modelC: {
      name: "EV / Forward RLDC",
      impliedEvB: modelCEvB,
      perShare: modelCPerShare,
    },
    modelD: {
      name: "隐含预期反推 (Reverse DCF)",
      impliedEvB,
      impliedUsdcRequiredB,
      usdcGapPct,
      impliedCagr2yPct,
    },
    fairValue,
  };
}

export function calculateValuation(
  inputs: ValuationInputs,
  currentPrice: number
): ValuationResult {
  const base = computeSingleScenario(inputs, currentPrice);
  const bearRes = computeSingleScenario(
    DEFAULT_SCENARIOS.bear.inputs,
    currentPrice
  );
  const bullRes = computeSingleScenario(
    DEFAULT_SCENARIOS.bull.inputs,
    currentPrice
  );

  return {
    ...base,
    bearFairValue: bearRes.fairValue,
    bullFairValue: bullRes.fairValue,
  };
}

export interface SensitivityCell {
  ratePct: number;
  usdcB: number;
  fairValue: number;
  ebitdaM: number;
  upsidePct: number;
}

export function buildSensitivityMatrix(
  inputs: ValuationInputs,
  currentPrice: number,
  ratesAxis: number[] = [2.25, 2.75, 3.25, 3.55, 4.0, 4.5],
  usdcAxis: number[] = [55, 65, 75, 85, 100, 120]
): SensitivityCell[][] {
  return usdcAxis.map((usdcB) =>
    ratesAxis.map((ratePct) => {
      const res = computeSingleScenario(
        { ...inputs, usdcAvgB: usdcB, rrrPct: ratePct },
        currentPrice
      );
      return {
        ratePct,
        usdcB,
        fairValue: res.fairValue,
        ebitdaM: res.annualRecurringEbitdaM,
        upsidePct:
          currentPrice > 0
            ? ((res.fairValue - currentPrice) / currentPrice) * 100
            : 0,
      };
    })
  );
}

export function simulateCoinbaseSplit(
  usdcB: number,
  rrrPct: number,
  coinbaseOnPlatformPct: number,
  circleOnPlatformPct: number,
  otherPartnerPct: number
) {
  // Clamp & normalize remainder to external DeFi/exchanges (50/50 Coinbase-Circle)
  const clampedSum = Math.min(
    100,
    coinbaseOnPlatformPct + circleOnPlatformPct + otherPartnerPct
  );
  const offPlatformExternalPct = Math.max(0, 100 - clampedSum);

  const grossReserveM = usdcB * 1000 * (rrrPct / 100);
  // Circle keeps: 100% on Circle platform, 0% on Coinbase platform, 50% on external off-platform, ~30% with other partners
  const circleRetainedRatio =
    (circleOnPlatformPct * 1.0 +
      coinbaseOnPlatformPct * 0.0 +
      offPlatformExternalPct * 0.5 +
      otherPartnerPct * 0.3) /
    100;
  const coinbaseTakeRatio =
    (coinbaseOnPlatformPct * 1.0 + offPlatformExternalPct * 0.5) / 100;
  const otherTakeRatio = (otherPartnerPct * 0.7) / 100;

  return {
    offPlatformExternalPct,
    grossReserveM,
    circleCoreRldcM: grossReserveM * circleRetainedRatio,
    coinbasePayoutM: grossReserveM * coinbaseTakeRatio,
    otherPayoutM: grossReserveM * otherTakeRatio,
    impliedCoreRldcMarginPct: circleRetainedRatio * 100,
  };
}
