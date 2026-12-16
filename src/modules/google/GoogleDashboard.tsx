import { useEffect, useMemo, useState } from 'react';
import { BarChart3, FlaskConical, Gauge, Radar } from 'lucide-react';
import {
  DEFAULT_BALANCE_AND_CONSENSUS,
  DEFAULT_CATALYSTS,
  DEFAULT_KEY_EVENTS,
  DEFAULT_QUARTERLY_FINANCIALS,
  DEFAULT_REVERSE_DCF_INPUTS,
  DEFAULT_SOTP_INPUTS,
} from './data/alphabetFundamentals';
import { useAutoRefreshSettings } from '@/context/AutoRefreshContext';
import { useLocalStorageState, useMarketData } from './hooks/useMarketData';
import { computeTechnicalSummary } from './lib/technicals';
import {
  buildPeerComparison,
  computeCoreMetrics,
  computeReverseDCF,
  computeSOTP,
  computeValuationVerdictAndZones,
} from './lib/valuation';
import type {
  BalanceSheetAndConsensus,
  CatalystItem,
  HistoryRange,
  ReverseDcfInputs,
  SotpInputs,
} from './types/dashboard';
import { TopTickerBar } from './components/TopTickerBar';
import { OverviewTab } from './components/OverviewTab';
import { ValuationLabTab } from './components/ValuationLabTab';
import { FundamentalsTab } from './components/FundamentalsTab';
import { CatalystsTab } from './components/CatalystsTab';
import { FundamentalsEditorModal } from './components/FundamentalsEditorModal';

type DashboardTab = 'overview' | 'valuation' | 'fundamentals' | 'catalysts';

const TABS: Array<{ id: DashboardTab; label: string; icon: typeof Gauge }> = [
  { id: 'overview', label: '总览与买卖点', icon: Gauge },
  { id: 'valuation', label: '估值实验室', icon: FlaskConical },
  { id: 'fundamentals', label: '基本面与 AI 叙事', icon: BarChart3 },
  { id: 'catalysts', label: '催化与风险雷达', icon: Radar },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [activeRange, setActiveRange] = useState<HistoryRange>('5y');
  const { intervalSec: refreshIntervalSec } = useAutoRefreshSettings();
  const [editorOpen, setEditorOpen] = useState(false);

  const [consensus, setConsensus] = useLocalStorageState<BalanceSheetAndConsensus>(
    'googl_consensus_v1',
    DEFAULT_BALANCE_AND_CONSENSUS,
  );
  const [sotpInputs, setSotpInputs] = useLocalStorageState<SotpInputs>(
    'googl_sotp_v1',
    DEFAULT_SOTP_INPUTS,
  );
  const [reverseDcfInputs, setReverseDcfInputs] = useLocalStorageState<ReverseDcfInputs>(
    'googl_rev_dcf_v1',
    DEFAULT_REVERSE_DCF_INPUTS,
  );
  const [catalysts, setCatalysts] = useLocalStorageState<CatalystItem[]>(
    'googl_catalysts_v1',
    DEFAULT_CATALYSTS,
  );

  const {
    snapshot,
    history5Y,
    activeHistory,
    loadingSnapshot,
    loadingHistory,
    refreshNow,
  } = useMarketData(refreshIntervalSec, activeRange);

  const livePrice = snapshot?.goog.price ?? 291.78;
  const treasury10YPct = snapshot?.treasury10Y.yieldPct ?? 4.923;

  // Keep WACC synced to live 10Y Treasury when user opts in
  useEffect(() => {
    if (reverseDcfInputs.linkWaccToTreasury) {
      const synced = Number((treasury10YPct + 4.5).toFixed(1));
      if (Math.abs(synced - reverseDcfInputs.waccPct) >= 0.1) {
        setReverseDcfInputs((prev) => ({ ...prev, waccPct: synced }));
      }
    }
  }, [reverseDcfInputs.linkWaccToTreasury, reverseDcfInputs.waccPct, setReverseDcfInputs, treasury10YPct]);

  const technicals = useMemo(
    () =>
      computeTechnicalSummary(history5Y?.candles ?? [], livePrice, {
        high: snapshot?.goog.fiftyTwoWeekHigh,
        low: snapshot?.goog.fiftyTwoWeekLow,
      }),
    [history5Y, livePrice, snapshot?.goog.fiftyTwoWeekHigh, snapshot?.goog.fiftyTwoWeekLow],
  );

  const core = useMemo(
    () =>
      computeCoreMetrics(
        livePrice,
        treasury10YPct,
        DEFAULT_QUARTERLY_FINANCIALS,
        consensus,
      ),
    [consensus, livePrice, treasury10YPct],
  );

  const sotp = useMemo(
    () => computeSOTP(sotpInputs, consensus, livePrice),
    [consensus, livePrice, sotpInputs],
  );

  const reverseDcf = useMemo(
    () => computeReverseDCF(livePrice, consensus, reverseDcfInputs),
    [consensus, livePrice, reverseDcfInputs],
  );

  const verdict = useMemo(
    () =>
      computeValuationVerdictAndZones(
        livePrice,
        treasury10YPct,
        core,
        sotp,
        reverseDcf,
        technicals,
        consensus,
      ),
    [consensus, core, livePrice, reverseDcf, sotp, technicals, treasury10YPct],
  );

  const peers = useMemo(() => {
    if (!snapshot) return [];
    return buildPeerComparison(snapshot, consensus, core);
  }, [consensus, core, snapshot]);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      <TopTickerBar
        snapshot={snapshot}
        verdict={verdict}
        isRefreshing={loadingSnapshot}
        onRefreshNow={() => void refreshNow()}
        onOpenEditor={() => setEditorOpen(true)}
      />

      {/* Unified Sub-Navigation Tabs */}
      <nav aria-label="Google 看板子导航" className="border-b border-slate-800/80 bg-[#0b111d]/80">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 overflow-x-auto no-scrollbar mobile-tab-scroller px-safe sm:px-6">
          <div className="flex items-center gap-1 py-2">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => {
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                    setActiveTab(tab.id);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 sm:py-1.5 text-xs font-medium transition active:scale-[0.97] cursor-pointer ${
                    active
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-500/35 shadow-sm'
                      : 'text-slate-400 border border-transparent hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="hidden lg:block text-[11px] text-slate-400 shrink-0">
            财务基线：Alphabet Q3 2026 10-Q · Yahoo Finance / FRED
          </div>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-[1440px] px-3.5 py-4 sm:px-6 sm:py-5">

        {activeTab === 'overview' && (
          <OverviewTab
            core={core}
            sotp={sotp}
            reverseDcf={reverseDcf}
            verdict={verdict}
            technicals={technicals}
            consensus={consensus}
            activeRange={activeRange}
            onChangeRange={setActiveRange}
            activeHistory={activeHistory}
            loadingHistory={loadingHistory}
          />
        )}

        {activeTab === 'valuation' && (
          <ValuationLabTab
            livePrice={livePrice}
            treasury10YPct={treasury10YPct}
            consensus={consensus}
            sotpInputs={sotpInputs}
            onChangeSotpInputs={setSotpInputs}
            onResetSotp={() => setSotpInputs(DEFAULT_SOTP_INPUTS)}
            sotp={sotp}
            reverseDcfInputs={reverseDcfInputs}
            onChangeReverseDcfInputs={setReverseDcfInputs}
            reverseDcf={reverseDcf}
            peers={peers}
          />
        )}

        {activeTab === 'fundamentals' && (
          <FundamentalsTab
            quarters={DEFAULT_QUARTERLY_FINANCIALS}
            consensus={consensus}
          />
        )}

        {activeTab === 'catalysts' && (
          <CatalystsTab
            events={DEFAULT_KEY_EVENTS}
            catalysts={catalysts}
            onChangeCatalysts={setCatalysts}
            onResetCatalysts={() => setCatalysts(DEFAULT_CATALYSTS)}
          />
        )}
      </main>

      <FundamentalsEditorModal
        key={editorOpen ? 'open' : 'closed'}
        open={editorOpen}
        consensus={consensus}
        onClose={() => setEditorOpen(false)}
        onSave={setConsensus}
        onReset={() => setConsensus(DEFAULT_BALANCE_AND_CONSENSUS)}
      />
    </div>
  );
}
