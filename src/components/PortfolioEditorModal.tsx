import { useId, useState, type FormEvent } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import { NativeModalDialog } from './NativeModalDialog';
import type {
  HoldingCurrency,
  PortfolioApiResponse,
  PortfolioCash,
  PortfolioData,
  PortfolioHolding,
} from '../lib/portfolioAdvisor';

interface PortfolioEditorModalProps {
  initial: PortfolioData;
  onClose: () => void;
  onSaved: (res: PortfolioApiResponse) => void;
}

export function PortfolioEditorModal({ initial, onClose, onSaved }: PortfolioEditorModalProps) {
  const titleId = useId();
  const [cash, setCash] = useState<PortfolioCash>({ ...initial.cash });
  const [holdings, setHoldings] = useState<PortfolioHolding[]>(
    initial.holdings.map((h) => ({ ...h })),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateHolding = (idx: number, patch: Partial<PortfolioHolding>) => {
    setHoldings((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        if (patch.symbol !== undefined) {
          const upper = patch.symbol.trim().toUpperCase();
          if (upper.endsWith('.HK') || /^\d{4,5}$/.test(upper)) {
            next.currency = 'HKD';
          }
        }
        return next;
      }),
    );
  };

  const addHolding = () => {
    setHoldings((prev) => [
      ...prev,
      {
        id: `h_${Date.now()}`,
        symbol: '',
        name: '',
        currency: 'USD',
        shares: 0,
        avgCost: 0,
      },
    ]);
  };

  const removeHolding = (idx: number) => {
    setHoldings((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const cleanedHoldings = holdings
        .filter((h) => h.symbol.trim().length > 0)
        .map((h) => ({
          ...h,
          symbol: h.symbol.trim().toUpperCase(),
          name: h.name.trim() || h.symbol.trim().toUpperCase(),
          shares: Number(h.shares) || 0,
          avgCost: Number(h.avgCost) || 0,
        }));

      const res = await fetch('/api/portfolio', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cash: {
            USD: Number(cash.USD) || 0,
            CNY: Number(cash.CNY) || 0,
            HKD: Number(cash.HKD) || 0,
          },
          holdings: cleanedHoldings,
        }),
      });
      const json = (await res.json()) as PortfolioApiResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `保存失败 (HTTP ${res.status})`);
      }
      onSaved(json);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  return (
    <NativeModalDialog
      labelledBy={titleId}
      onClose={onClose}
      dismissible={!saving}
      panelClassName="sm:max-w-2xl"
    >
      <div className="w-full max-h-[88dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xl">
        {/* Mobile Sheet Grabber */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <div className="w-9 h-1 rounded-full bg-[var(--border-strong)]" />
        </div>
        {/* Fixed Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 sm:py-4 bg-[var(--surface-card)] border-b border-[var(--border-subtle)]">
          <div>
            <h1 id={titleId} className="text-base font-bold text-[var(--text-primary)]">编辑持仓与现金</h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              保存后自动同步云端，iPhone 与 Mac 实时一致
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="关闭弹窗"
            className="w-9 h-9 rounded-xl bg-[var(--surface-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col flex-1 min-h-0">
          {/* Independent Scrollable Form Area */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-5">
          {/* Cash Section */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">可用现金储备</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  { key: 'USD', label: '美元 (USD $)' },
                  { key: 'CNY', label: '人民币 (CNY ¥)' },
                  { key: 'HKD', label: '港币 (HKD HK$)' },
                ] as const
              ).map(({ key, label }) => (
                <label key={key} className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">{label}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={cash[key]}
                    onChange={(e) =>
                      setCash((prev) => ({ ...prev, [key]: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 rounded-xl text-base sm:text-sm tabular-nums bg-[var(--surface-subtle)] text-[var(--text-primary)] border border-[var(--border-subtle)] focus:border-[var(--accent)] outline-none"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Holdings Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                持仓明细（港股代码加 .HK，如 0700.HK）
              </div>
              <button
                type="button"
                onClick={addHolding}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>新增标的</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {holdings.map((h, idx) => (
                <div
                  key={h.id}
                  className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] space-y-2.5"
                >
                  <div className="grid grid-cols-12 gap-2">
                    <label className="col-span-4 sm:col-span-3 space-y-1">
                      <span className="text-[10px] text-[var(--text-muted)]">代码</span>
                      <input
                        type="text"
                        placeholder="GOOG"
                        value={h.symbol}
                        onChange={(e) => updateHolding(idx, { symbol: e.target.value })}
                        className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg text-base sm:text-xs font-mono-num uppercase bg-[var(--surface-card)] text-[var(--text-primary)] border border-[var(--border-subtle)] focus:border-[var(--accent)] outline-none"
                      />
                    </label>
                    <label className="col-span-5 sm:col-span-5 space-y-1">
                      <span className="text-[10px] text-[var(--text-muted)]">名称</span>
                      <input
                        type="text"
                        placeholder="展示名称"
                        value={h.name}
                        onChange={(e) => updateHolding(idx, { name: e.target.value })}
                        className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg text-base sm:text-xs bg-[var(--surface-card)] text-[var(--text-primary)] border border-[var(--border-subtle)] focus:border-[var(--accent)] outline-none"
                      />
                    </label>
                    <label className="col-span-3 sm:col-span-3 space-y-1">
                      <span className="text-[10px] text-[var(--text-muted)]">币种</span>
                      <select
                        value={h.currency}
                        onChange={(e) =>
                          updateHolding(idx, { currency: e.target.value as HoldingCurrency })
                        }
                        className="w-full px-2 py-2 sm:py-1.5 rounded-lg text-base sm:text-xs bg-[var(--surface-card)] text-[var(--text-primary)] border border-[var(--border-subtle)] focus:border-[var(--accent)] outline-none"
                      >
                        <option value="USD">USD</option>
                        <option value="HKD">HKD</option>
                        <option value="CNY">CNY</option>
                      </select>
                    </label>
                    <div className="hidden sm:flex sm:col-span-1 items-end justify-end">
                      <button
                        type="button"
                        onClick={() => removeHolding(idx)}
                        title="删除此标的"
                        aria-label={`删除 ${h.name || h.symbol || '此标的'}`}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2 items-end">
                    <label className="col-span-5 sm:col-span-6 space-y-1">
                      <span className="text-[10px] text-[var(--text-muted)]">持股数</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={h.shares}
                        onChange={(e) =>
                          updateHolding(idx, { shares: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg text-base sm:text-xs tabular-nums bg-[var(--surface-card)] text-[var(--text-primary)] border border-[var(--border-subtle)] focus:border-[var(--accent)] outline-none"
                      />
                    </label>
                    <label className="col-span-5 sm:col-span-6 space-y-1">
                      <span className="text-[10px] text-[var(--text-muted)]">
                        成本价 ({h.currency})
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        value={h.avgCost}
                        onChange={(e) =>
                          updateHolding(idx, { avgCost: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2.5 py-2 sm:py-1.5 rounded-lg text-base sm:text-xs tabular-nums bg-[var(--surface-card)] text-[var(--text-primary)] border border-[var(--border-subtle)] focus:border-[var(--accent)] outline-none"
                      />
                    </label>
                    <div className="col-span-2 sm:hidden flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeHolding(idx)}
                        title="删除此标的"
                        aria-label={`删除 ${h.name || h.symbol || '此标的'}`}
                        className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          </div>

          {/* Fixed Bottom Footer (always visible on iPhone) */}
          <div className="shrink-0 px-5 pt-3 pb-safe bg-[var(--surface-card)] border-t border-[var(--border-subtle)] space-y-2">
            {error && <p role="alert" className="text-xs text-rose-500 font-medium">{error}</p>}

            <div className="flex items-center justify-end gap-2.5 pb-1">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:opacity-90 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] text-white hover:opacity-95 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? '同步中…' : '保存并同步云端'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </NativeModalDialog>
  );
}
