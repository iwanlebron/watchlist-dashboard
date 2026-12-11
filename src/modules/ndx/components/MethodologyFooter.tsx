import { useState } from "react";
import { ChevronDown, ChevronUp, Info } from "lucide-react";

export function MethodologyFooter() {
  const [open, setOpen] = useState(false);

  return (
    <footer className="terminal-card rounded-xl p-4 text-xs text-slate-400">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between text-left text-slate-300 hover:text-cyan-200 transition cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 font-medium">
          <Info className="w-4 h-4 text-cyan-400" />
          <span>指标口径、数据源与算法说明（点击展开 / 收起）</span>
        </span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {open && (
        <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3 leading-relaxed">
          <div className="space-y-1.5">
            <p>
              <strong className="text-slate-200">1. 加权 Forward P/E（谐波平均法）：</strong>
              先从 Nasdaq 官方接口拉取全部 101 只成分股，再通过 Yahoo Finance 批量拉取实时市值与{" "}
              <code>forwardPE</code>（过滤 ≤0 或 ≥300 的异常值），按{" "}
              <code>Σw / Σ(w / ForwardPE)</code> 计算。等价于“总市值 ÷ 预期总净利润”，避免极端高估值个股扭曲算术均值。
            </p>
            <p>
              <strong className="text-slate-200">2. 隐含 EPS 增速与 PEG：</strong>
              在同时具备有效 TTM P/E 与 Forward P/E 的共同成分股集合上，计算盈利收益率{" "}
              <code>(ForwardEY / TrailingEY - 1) × 100%</code>，再以{" "}
              <code>Weighted Forward P/E ÷ Implied EPS Growth</code> 估算指数层面 PEG。
            </p>
          </div>
          <div className="space-y-1.5">
            <p>
              <strong className="text-slate-200">3. 宏观利率与 ERP：</strong>
              美债数据直接取自 St. Louis Fed (FRED) 每日更新的 <code>DGS10</code>（10 年期名义国债）与{" "}
              <code>DFII10</code>（10 年期 TIPS 实际利率）。名义 ERP ={" "}
              <code>1 / Weighted Forward P/E - US10Y</code>。
            </p>
            <p>
              <strong className="text-slate-200">4. 现金流质量与结构：</strong>
              Top 12 重仓股权重优先采用 QQQ 官方 <code>topHoldings</code> 修正权重，现金流采用{" "}
              <code>quoteSummary.financialData</code> 中的 <code>freeCashflow</code> 与{" "}
              <code>operatingCashflow</code>（CapEx ≈ OCF - FCF）。本看板仅供个人投研观察，不构成投资建议。
            </p>
          </div>
        </div>
      )}
    </footer>
  );
}
