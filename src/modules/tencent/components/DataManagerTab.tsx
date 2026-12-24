import { useRef, useState } from 'react';
import { BookOpen, Download, PlusCircle, RotateCcw, Upload } from 'lucide-react';
import type { QuarterlyFinancial } from '../types/financials';

interface DataManagerTabProps {
  quarters: QuarterlyFinancial[];
  onAddOrUpdateQuarter: (quarter: QuarterlyFinancial) => void;
  onImportQuarters: (quarters: QuarterlyFinancial[]) => void;
  onResetQuarters: () => void;
}

export function DataManagerTab({
  quarters,
  onAddOrUpdateQuarter,
  onImportQuarters,
  onResetQuarters,
}: DataManagerTabProps) {
  const latest = quarters[quarters.length - 1];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState<QuarterlyFinancial>({
    ...latest,
    quarter: '2026 Q4',
    reportDate: '2027-03-18',
    note: '',
    estimatedFields: [],
  });

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(quarters, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tencent-quarterly-data-${latest.quarter.replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('已导出全部季度财务 JSON 文件');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (
        !Array.isArray(parsed) ||
        parsed.length < 4 ||
        typeof parsed[0]?.quarter !== 'string' ||
        typeof parsed[0]?.revenue !== 'number'
      ) {
        setStatusMessage('导入失败：JSON 格式不符合季度财务数组结构（至少需要 4 个季度）');
        return;
      }
      onImportQuarters(parsed as QuarterlyFinancial[]);
      setStatusMessage(`成功导入 ${parsed.length} 个季度财务数据并刷新估值`);
    } catch {
      setStatusMessage('导入失败：无法解析 JSON 文件');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.quarter.trim()) return;
    onAddOrUpdateQuarter({
      ...form,
      quarter: form.quarter.trim(),
    });
    setShowForm(false);
    setStatusMessage(`已保存 ${form.quarter.trim()} 财报记录并自动更新 TTM 与估值模型`);
  };

  const numField = (
    key: keyof QuarterlyFinancial,
    label: string,
    step = '1',
  ) => (
    <label className="block space-y-1">
      <span className="text-[11px] text-slate-400">{label}</span>
      <input
        type="number"
        step={step}
        value={Number(form[key] ?? 0)}
        onChange={(e) =>
          setForm((prev) => ({ ...prev, [key]: Number(e.target.value) }))
        }
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-sky-500 tabular-nums"
      />
    </label>
  );

  return (
    <div className="space-y-5">
      {/* 操作栏 */}
      <section className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              结构化季报数据库（默认内置 2025 Q1 – 2026 Q3）
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              一年仅更新 4 次。新季报发布后可直接录入或导入 JSON，所有数据持久化保存在本地浏览器中
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowForm((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/25 cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              {showForm ? '收起录入表单' : '录入 / 更新季度财报'}
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              导出 JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              导入 JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                onResetQuarters();
                setStatusMessage('已恢复至 2026 Q3 公开基准数据集');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复基准数据
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            {statusMessage}
          </div>
        )}

        {/* 新增/更新表单 */}
        {showForm && (
          <form
            onSubmit={handleSubmitForm}
            className="mt-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-sky-300">
                录入新季度或覆写同名季度（金额单位：亿元人民币）
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-400">季度名称（如 2026 Q4）</span>
                <input
                  type="text"
                  value={form.quarter}
                  onChange={(e) => setForm((p) => ({ ...p, quarter: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-sky-500"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-slate-400">披露日期</span>
                <input
                  type="text"
                  value={form.reportDate}
                  onChange={(e) => setForm((p) => ({ ...p, reportDate: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-sky-500"
                />
              </label>
              {numField('revenue', '总营收 (亿元)')}
              {numField('revenueYoY', '营收 YoY (%)', '0.1')}
              {numField('grossProfit', '毛利 (亿元)')}
              {numField('grossProfitYoY', '毛利 YoY (%)', '0.1')}
              {numField('nonIfrsOp', 'Non-IFRS OP (亿元)')}
              {numField('nonIfrsOpYoY', 'OP YoY (%)', '0.1')}
              {numField('nonIfrsNp', 'Non-IFRS 净利 (亿元)')}
              {numField('nonIfrsNpYoY', '净利 YoY (%)', '0.1')}
              {numField('vasRev', 'VAS 营收 (亿元)')}
              {numField('marketingRev', '广告营收 (亿元)')}
              {numField('fbsRev', 'FBS 营收 (亿元)')}
              {numField('capex', 'CapEx (亿元)')}
              {numField('fcf', '报告 FCF (亿元)')}
              {numField('normalizedFcf', '正常化 FCF (亿元)')}
              {numField('netCash', '净现金/净负债 (亿元)')}
              {numField('listedInvest', '上市投资公允 (亿元)')}
              {numField('unlistedInvest', '非上市投资账面 (亿元)')}
              {numField('associatesNp', '联营损益估算 (亿元)')}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                保存并刷新观察台
              </button>
            </div>
          </form>
        )}

        {/* 季度明细表 */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-right text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 text-left font-medium">季度</th>
                <th className="px-2 py-2.5 font-medium">营收</th>
                <th className="px-2 py-2.5 font-medium">营收YoY</th>
                <th className="px-2 py-2.5 font-medium">毛利</th>
                <th className="px-2 py-2.5 font-medium">Non-IFRS OP</th>
                <th className="px-2 py-2.5 font-medium">Non-IFRS 净利</th>
                <th className="px-2 py-2.5 font-medium">CapEx</th>
                <th className="px-2 py-2.5 font-medium">报告 FCF</th>
                <th className="px-2 py-2.5 font-medium">净现金</th>
                <th className="px-2 py-2.5 font-medium">上市投资</th>
                <th className="pl-2 py-2.5 font-medium">非上市投资</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono text-slate-300">
              {quarters.map((q) => (
                <tr key={q.quarter} className="hover:bg-slate-900/60 transition-colors">
                  <td className="py-2.5 pr-3 text-left font-sans font-medium text-slate-100">
                    <div>{q.quarter}</div>
                    <div className="text-[10px] text-slate-500">{q.reportDate}</div>
                  </td>
                  <td className="px-2 py-2.5">{q.revenue}</td>
                  <td className="px-2 py-2.5 text-sky-300">+{q.revenueYoY}%</td>
                  <td className="px-2 py-2.5">{q.grossProfit}</td>
                  <td className="px-2 py-2.5">{q.nonIfrsOp}</td>
                  <td className="px-2 py-2.5 font-semibold text-white">{q.nonIfrsNp}</td>
                  <td className="px-2 py-2.5 text-amber-300">{q.capex}</td>
                  <td className={`px-2 py-2.5 ${q.fcf < 0 ? 'text-emerald-400' : 'text-slate-200'}`}>
                    {q.fcf}
                  </td>
                  <td className={`px-2 py-2.5 ${q.netCash < 0 ? 'text-amber-300' : 'text-slate-300'}`}>
                    {q.netCash}
                  </td>
                  <td className="px-2 py-2.5 text-violet-300">{q.listedInvest}</td>
                  <td className="pl-2 py-2.5 text-sky-200">{q.unlistedInvest}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          注：表格金额单位均为亿元人民币。部分未单独披露季度细分的联营损益与季中投资组合估值采用公开指引与线性插值估算（标记于底层字段元信息中），重大财报锚点（如 2025 全年、2026 Q1–Q3 核心损益与 Q3 投资公允价值 5,050 亿 / 3,970 亿）均对照财报原文校准。
        </p>
      </section>

      {/* 公式与估值方法论手册 */}
      <section className="rounded-xl border border-slate-800 bg-[#0f1624] p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <BookOpen className="h-4 w-4 text-sky-400" />
          核心估值公式与指标口径说明
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3.5 space-y-1.5 text-xs">
            <div className="font-semibold text-sky-300">1. 主业隐含估值 (Core PE)</div>
            <p className="font-mono text-[11px] text-slate-300">
              主业隐含市值 = 总市值(RMB) - 净现金 - [上市投资×(1-折价1) + 非上市投资×(1-折价2)]
            </p>
            <p className="text-slate-400">
              剔除投资组合与净现金后，除以 TTM Non-IFRS 归母净利润（扣除联营合营损益），真实反映市场给与微信+游戏+广告+云主业的估值倍数。
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3.5 space-y-1.5 text-xs">
            <div className="font-semibold text-emerald-300">2. 股东总回报率 (TSR Yield) 与 ERP</div>
            <p className="font-mono text-[11px] text-slate-300">
              TSR = (年度现金分红 + 年度回购注销金额) / 港币总市值
            </p>
            <p className="text-slate-400">
              主业盈利收益率 (1 / Core PE) 与 10 年期美债收益率之差即主业股权风险溢价 (Core ERP)，用于衡量外资无风险利率约束下的相对吸引力。
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3.5 space-y-1.5 text-xs">
            <div className="font-semibold text-amber-300">3. Reverse DCF（隐含预期反推）</div>
            <p className="font-mono text-[11px] text-slate-300">
              PV(5Y FCF @ g) + PV(Terminal Value @ WACC, tg) == 主业隐含市值
            </p>
            <p className="text-slate-400">
              不拍脑袋预测 10 年现金流，而是通过二分法反解当前股价隐含的市场对未来 5 年 FCF 复合增速预期，一眼识别过度悲观或过热。
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3.5 space-y-1.5 text-xs">
            <div className="font-semibold text-violet-300">4. AI 周期双口径 FCF 监控</div>
            <p className="font-mono text-[11px] text-slate-300">
              正常化 FCF = 报告 FCF + 阶段性大额 AI 算力预付
            </p>
            <p className="text-slate-400">
              2026 Q2–Q3 腾讯集中采购 GPU 与混元 Hy4 训练算力导致报告 FCF 阶段性转负；观察台同时追踪报告口径与正常化口径，避免在算力投入期误判主业造血能力。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
