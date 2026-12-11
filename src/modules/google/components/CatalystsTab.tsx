import { Calendar, Plus, Radar, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import type { CatalystItem, CatalystStatus, KeyEventCountdown } from '../types/dashboard';

interface CatalystsTabProps {
  events: KeyEventCountdown[];
  catalysts: CatalystItem[];
  onChangeCatalysts: (next: CatalystItem[]) => void;
  onResetCatalysts: () => void;
}

const STATUS_OPTIONS: Array<{ value: CatalystStatus; label: string; cls: string }> = [
  {
    value: 'fermenting',
    label: '利空/分歧发酵中',
    cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  {
    value: 'digesting',
    label: '市场消化中',
    cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  {
    value: 'watching',
    label: '持续观察',
    cls: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  {
    value: 'priced_in',
    label: '利好兑现/已计价',
    cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
];

function computeDaysUntil(dateStr: string): number {
  const target = new Date(`${dateStr}T00:00:00Z`).getTime();
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - todayUtc) / 86_400_000);
}

export function CatalystsTab({
  events,
  catalysts,
  onChangeCatalysts,
  onResetCatalysts,
}: CatalystsTabProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');

  const handleStatusChange = (id: string, status: CatalystStatus) => {
    onChangeCatalysts(
      catalysts.map((item) =>
        item.id === id
          ? { ...item, status, updatedAt: new Date().toISOString().slice(0, 10) }
          : item,
      ),
    );
  };

  const handleNoteChange = (id: string, note: string) => {
    onChangeCatalysts(
      catalysts.map((item) => (item.id === id ? { ...item, note } : item)),
    );
  };

  const handleAddCatalyst = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: CatalystItem = {
      id: `custom-${Date.now()}`,
      title: newTitle.trim(),
      category: 'AI 与搜索',
      status: 'watching',
      impact: '中性观察',
      summary: newSummary.trim() || '用户自定义追踪事项',
      note: '',
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    onChangeCatalysts([item, ...catalysts]);
    setNewTitle('');
    setNewSummary('');
  };

  return (
    <div className="space-y-5">
      {/* Event Countdowns */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-slate-100">关键事件与财报窗口倒计时</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {events.map((ev) => {
            const days = computeDaysUntil(ev.date);
            return (
              <div
                key={ev.id}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">
                      {ev.category}
                    </span>
                    <span className="font-mono-num text-slate-400">{ev.date}</span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-semibold text-white">{ev.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {ev.description}
                  </p>
                </div>
                <div className="mt-3 border-t border-slate-800/80 pt-2.5 flex items-baseline justify-between">
                  <span className="text-xs text-slate-500">距今窗口</span>
                  <span className="font-mono-num text-lg font-bold text-amber-300">
                    {days >= 0 ? `${days} 天` : `已过去 ${Math.abs(days)} 天`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Catalyst & Risk Cards */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0f1623] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Radar className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                核心叙事与风险催化追踪看板
              </h2>
              <p className="text-xs text-slate-400">
                状态标签与研判笔记自动保存至本地，用于复盘「估值折价是否已被事件证伪」
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetCatalysts}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复默认雷达
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {catalysts.map((item) => {
            const currentOpt =
              STATUS_OPTIONS.find((o) => o.value === item.status) ?? STATUS_OPTIONS[2];
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="rounded bg-slate-800 px-2 py-0.5">{item.category}</span>
                      <span>更新于 {item.updatedAt}</span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-white">{item.title}</h3>
                  </div>

                  <select
                    value={item.status}
                    onChange={(e) =>
                      handleStatusChange(item.id, e.target.value as CatalystStatus)
                    }
                    className={`rounded-lg border px-2 py-1 text-xs font-medium outline-none cursor-pointer ${currentOpt.cls}`}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-slate-900 text-slate-200">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{item.summary}</p>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    个人跟踪笔记 / 触发应对预案
                  </label>
                  <textarea
                    rows={2}
                    value={item.note}
                    onChange={(e) => handleNoteChange(item.id, e.target.value)}
                    placeholder="记录触发条件、估值修正幅度..."
                    className="w-full rounded-lg border border-slate-800 bg-[#0b111d] px-3 py-2 text-xs text-slate-200 outline-none focus:border-sky-500"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Custom Catalyst */}
        <form
          onSubmit={handleAddCatalyst}
          className="mt-5 rounded-xl border border-dashed border-slate-700 bg-slate-900/30 p-4 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs text-slate-400 mb-1">新增催化/风险追踪项</label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="例如：Q4 2026 搜索广告 CPC 增速"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-sky-500"
            />
          </div>
          <div className="flex-[1.5] min-w-[240px]">
            <label className="block text-xs text-slate-400 mb-1">核心观察描述</label>
            <input
              type="text"
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="说明需要验证的核心指标或预期..."
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-sky-500"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            添加追踪
          </button>
        </form>
      </div>
    </div>
  );
}
