"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart2,
  Calculator,
  Coins,
  Compass,
  FileSpreadsheet,
  Network,
  Radar,
} from "lucide-react";
import { TopTickerBar } from "@circle/components/TopTickerBar";
import { ArcChainTab } from "@circle/components/tabs/ArcChainTab";
import { CompsRiskTab } from "@circle/components/tabs/CompsRiskTab";
import { FinancialsGrowthTab } from "@circle/components/tabs/FinancialsGrowthTab";
import { NowcastRatesTab } from "@circle/components/tabs/NowcastRatesTab";
import { OnchainMarketTab } from "@circle/components/tabs/OnchainMarketTab";
import { OverviewTab, type TabKey } from "@circle/components/tabs/OverviewTab";
import { ValuationLabTab } from "@circle/components/tabs/ValuationLabTab";
import { useAutoRefreshSettings, useOnAutoRefresh } from "@/context/AutoRefreshContext";
import { readSwrCache, writeSwrCache } from "@/lib/swrCache";
import {
  DEFAULT_SOFR_TO_RRR_SPREAD_BPS,
  FALLBACK_ARC,
  FALLBACK_MARKET,
  FALLBACK_RATES,
  FALLBACK_STABLECOINS,
} from "@circle/data/crcl-baseline";
import { computeTechnicals, evaluateTradingSignals } from "@circle/lib/signals";
import {
  calculateNowcast,
  calculateValuation,
  DEFAULT_SCENARIOS,
} from "@circle/lib/valuation";
import type {
  ArcChainDataResponse,
  MarketDataResponse,
  RatesDataResponse,
  ScenarioPreset,
  StablecoinDataResponse,
  ValuationInputs,
} from "@circle/types/crcl";

const TABS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "overview", label: "总览决策舱", icon: Compass },
  { key: "nowcast", label: "实时营收 & 利率", icon: Radar },
  { key: "valuation", label: "动态估值工作台", icon: Calculator },
  { key: "onchain", label: "链上格局与份额", icon: Coins },
  { key: "arc", label: "Arc 链监测", icon: Network },
  { key: "financials", label: "分润与第二曲线", icon: FileSpreadsheet },
  { key: "comps", label: "可比估值与风险", icon: BarChart2 },
];

export function DashboardShell() {
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [market, setMarket] = useState<MarketDataResponse>(
    () => readSwrCache<MarketDataResponse>("swr_circle_market_v1") ?? FALLBACK_MARKET
  );
  const [stablecoins, setStablecoins] = useState<StablecoinDataResponse>(
    () => readSwrCache<StablecoinDataResponse>("swr_circle_stable_v1") ?? FALLBACK_STABLECOINS
  );
  const [rates, setRates] = useState<RatesDataResponse>(
    () => readSwrCache<RatesDataResponse>("swr_circle_rates_v1") ?? FALLBACK_RATES
  );
  const [arc, setArc] = useState<ArcChainDataResponse>(
    () => readSwrCache<ArcChainDataResponse>("swr_circle_arc_v1") ?? FALLBACK_ARC
  );
  const [loadingInitial, setLoadingInitial] = useState(
    () => !readSwrCache<MarketDataResponse>("swr_circle_market_v1")
  );
  const [refreshing, setRefreshing] = useState(false);
  const { resetCountdown } = useAutoRefreshSettings();

  const [preset, setPreset] = useState<ScenarioPreset>("base");
  const [inputs, setInputs] = useState<ValuationInputs>(
    DEFAULT_SCENARIOS.base.inputs
  );

  const fetchAll = useCallback(async (isInitial = false) => {
    if (!isInitial) setRefreshing(true);
    try {
      const pMarket = fetch("/api/circle/market", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as MarketDataResponse;
          setMarket(data);
          writeSwrCache("swr_circle_market_v1", data);
          setLoadingInitial(false);
        })
        .catch(() => {});

      const pStable = fetch("/api/circle/stablecoins", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as StablecoinDataResponse;
          setStablecoins(data);
          writeSwrCache("swr_circle_stable_v1", data);
        })
        .catch(() => {});

      const pRates = fetch("/api/circle/rates", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as RatesDataResponse;
          setRates(data);
          writeSwrCache("swr_circle_rates_v1", data);
        })
        .catch(() => {});

      const pArc = fetch("/api/circle/arc", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as ArcChainDataResponse;
          setArc(data);
          writeSwrCache("swr_circle_arc_v1", data);
        })
        .catch(() => {});

      await Promise.allSettled([pMarket, pStable, pRates, pArc]);
    } catch (err) {
      console.error("Failed to refresh dashboard data:", err);
    } finally {
      setLoadingInitial(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll(true);
  }, [fetchAll]);

  useOnAutoRefresh(() => {
    void fetchAll(false);
  });

  const valuation = useMemo(
    () => calculateValuation(inputs, market.quote.price),
    [inputs, market.quote.price]
  );

  const nowcast = useMemo(
    () =>
      calculateNowcast(
        stablecoins.usdc.qtdAvgB,
        rates.sofr.latest,
        DEFAULT_SOFR_TO_RRR_SPREAD_BPS,
        inputs.coreRldcMarginPct,
        inputs.recurringNonInterestM / 4
      ),
    [
      stablecoins.usdc.qtdAvgB,
      rates.sofr.latest,
      inputs.coreRldcMarginPct,
      inputs.recurringNonInterestM,
    ]
  );

  const technicals = useMemo(
    () =>
      computeTechnicals(
        market.history,
        market.quote.fiftyTwoWeekLow,
        market.quote.fiftyTwoWeekHigh
      ),
    [market.history, market.quote.fiftyTwoWeekLow, market.quote.fiftyTwoWeekHigh]
  );

  const signal = useMemo(
    () =>
      evaluateTradingSignals(
        market.quote.price,
        valuation,
        technicals,
        market.quote.fiftyTwoWeekLow,
        stablecoins.usdc.change30dPct
      ),
    [
      market.quote.price,
      valuation,
      technicals,
      market.quote.fiftyTwoWeekLow,
      stablecoins.usdc.change30dPct,
    ]
  );

  const handleApplyPreset = (nextPreset: Exclude<ScenarioPreset, "custom">) => {
    setPreset(nextPreset);
    setInputs(DEFAULT_SCENARIOS[nextPreset].inputs);
  };

  const handleChangeInputs = (
    next: ValuationInputs,
    nextPreset: ScenarioPreset = "custom"
  ) => {
    setPreset(nextPreset);
    setInputs(next);
  };

  const handleSyncLiveMacro = () => {
    setPreset("custom");
    setInputs((prev) => ({
      ...prev,
      usdcAvgB: Number(stablecoins.usdc.qtdAvgB.toFixed(1)),
      rrrPct: Number(rates.impliedRrrPct.toFixed(2)),
    }));
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopTickerBar
        market={market}
        stablecoins={stablecoins}
        rates={rates}
        valuation={valuation}
        signal={signal}
        refreshing={refreshing}
        onRefresh={() => {
          resetCountdown();
          void fetchAll(false);
        }}
      />

      {/* Sub-nav Tabs */}
      <nav aria-label="Circle 看板子导航" className="border-b border-slate-800/80 bg-[#0b111d]/80">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 overflow-x-auto no-scrollbar mobile-tab-scroller px-safe sm:px-6">
          <div className="flex items-center gap-1 py-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => {
                    e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
                    setActiveTab(tab.key);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 sm:py-1.5 text-xs font-medium transition active:scale-[0.97] cursor-pointer ${
                    active
                      ? "bg-sky-500/15 text-sky-300 border border-sky-500/35 shadow-sm"
                      : "text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-2 text-[11px] text-slate-400 lg:flex shrink-0">
            <Activity className="h-3.5 w-3.5 text-sky-400" />
            <span>当前估值方案:</span>
            <span className="font-semibold text-slate-200">
              {preset === "custom"
                ? "自定义参数"
                : DEFAULT_SCENARIOS[preset].label}
            </span>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3.5 py-4 sm:px-6 sm:py-5">
        {loadingInitial ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="terminal-card h-[460px] animate-pulse rounded-xl lg:col-span-7" />
            <div className="terminal-card h-[460px] animate-pulse rounded-xl lg:col-span-5" />
          </div>
        ) : (
          <>
            {activeTab === "overview" && (
              <OverviewTab
                market={market}
                stablecoins={stablecoins}
                rates={rates}
                arc={arc}
                nowcast={nowcast}
                valuation={valuation}
                inputs={inputs}
                technicals={technicals}
                signal={signal}
                onSelectTab={setActiveTab}
              />
            )}
            {activeTab === "nowcast" && (
              <NowcastRatesTab
                stablecoins={stablecoins}
                rates={rates}
                inputs={inputs}
                currentPrice={market.quote.price}
              />
            )}
            {activeTab === "valuation" && (
              <ValuationLabTab
                inputs={inputs}
                preset={preset}
                valuation={valuation}
                currentPrice={market.quote.price}
                liveUsdcB={stablecoins.usdc.currentB}
                liveRrrPct={rates.impliedRrrPct}
                onChangeInputs={handleChangeInputs}
                onApplyPreset={handleApplyPreset}
                onSyncLiveMacro={handleSyncLiveMacro}
              />
            )}
            {activeTab === "onchain" && (
              <OnchainMarketTab
                stablecoins={stablecoins}
                arc={arc}
                onOpenArcTab={() => setActiveTab("arc")}
              />
            )}
            {activeTab === "arc" && (
              <ArcChainTab
                arc={arc}
                stablecoins={stablecoins}
                liveRrrPct={rates.impliedRrrPct}
              />
            )}
            {activeTab === "financials" && (
              <FinancialsGrowthTab
                stablecoins={stablecoins}
                arc={arc}
                liveRrrPct={rates.impliedRrrPct}
                onOpenArcTab={() => setActiveTab("arc")}
              />
            )}
            {activeTab === "comps" && <CompsRiskTab market={market} />}
          </>
        )}
      </main>
    </div>
  );
}
