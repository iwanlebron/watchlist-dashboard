import { RotateCcw, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { NativeModalDialog } from '@/components/NativeModalDialog';
import type { BalanceSheetAndConsensus } from '../types/dashboard';

interface FundamentalsEditorModalProps {
  open: boolean;
  consensus: BalanceSheetAndConsensus;
  onClose: () => void;
  onSave: (next: BalanceSheetAndConsensus) => void;
  onReset: () => void;
}

export function FundamentalsEditorModal({
  open,
  consensus,
  onClose,
  onSave,
  onReset,
}: FundamentalsEditorModalProps) {
  const titleId = useId();
  const [draft, setDraft] = useState<BalanceSheetAndConsensus>(consensus);

  useEffect(() => {
    if (open) setDraft(consensus);
  }, [open, consensus]);

  if (!open) return null;

  const updateField = (key: keyof BalanceSheetAndConsensus, raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    setDraft((prev) => ({ ...prev, [key]: num }));
  };

  const numericFields: Array<{
    key: keyof BalanceSheetAndConsensus;
    label: string;
    step?: number;
  }> = [
    { key: 'ntmEpsConsensus', label: 'NTM EPS 一致预期 ($/股)', step: 0.1 },
    { key: 'expectedEpsCagr3Y', label: '3Y EPS 预期 CAGR (%)', step: 0.5 },
    { key: 'ntmServicesEbit', label: 'NTM Google Services EBIT ($B)', step: 1 },
    { key: 'ntmCloudRevenue', label: 'NTM Google Cloud 营收 ($B)', step: 1 },
    { key: 'ntmCorporateCost', label: 'NTM 总部未分配费用 ($B)', step: 0.5 },
    { key: 'cashAndMarketableDebt', label: '现金及有价债券 ($B)', step: 1 },
    { key: 'marketableEquity', label: '公开/战略股权证券 ($B)', step: 1 },
    { key: 'totalDebt', label: '长期债务 ($B)', step: 1 },
    { key: 'dilutedShares', label: '稀释后总股本 (十亿股)', step: 0.05 },
    { key: 'sp500ForwardPe', label: 'S&P 500 Forward P/E 基准', step: 0.5 },
    { key: 'cloudBacklog', label: 'Google Cloud 积压订单 ($B)', step: 5 },
    { key: 'annualDividendPerShare', label: '每股年化分红 ($/股)', step: 0.04 },
  ];

  return (
    <NativeModalDialog
      open={open}
      labelledBy={titleId}
      onClose={onClose}
      alignBottomOnMobile={false}
      panelClassName="max-w-2xl"
    >
      <div className="w-full rounded-2xl border border-slate-700 bg-[#0f1623] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h1 id={titleId} className="text-base font-semibold text-white">
              财报基线与华尔街一致预期参数
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              下次季报发布后可在此直接更新最新数据，所有估值指标与买卖区间将即时重算
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 max-h-[65dvh] overflow-y-auto overscroll-contain">
          {numericFields.map((f) => (
            <label key={f.key} className="block">
              <span className="text-xs text-slate-400">{f.label}</span>
              <input
                type="number"
                inputMode="decimal"
                step={f.step ?? 0.1}
                value={Number(draft[f.key])}
                onChange={(e) => updateField(f.key, e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 sm:py-1.5 font-mono-num text-base sm:text-sm text-white outline-none focus:border-sky-500"
              />
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复 Q3 2026 默认值
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
            >
              应用并重算
            </button>
          </div>
        </div>
      </div>
    </NativeModalDialog>
  );
}
