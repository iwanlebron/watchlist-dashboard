export function fmtNumber(val: number | null | undefined, digits = 2, suffix = ""): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "--";
  return `${val.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}${suffix}`;
}

export function fmtSigned(val: number | null | undefined, digits = 2, suffix = ""): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "--";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(digits)}${suffix}`;
}

export function fmtUsdCompact(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "--";
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function fmtDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return "--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function signalStyle(status: "green" | "amber" | "red") {
  if (status === "green") {
    return {
      dot: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]",
      badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      border: "border-emerald-500/30",
      label: "偏有利",
    };
  }
  if (status === "red") {
    return {
      dot: "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.7)]",
      badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
      border: "border-rose-500/30",
      label: "明显承压",
    };
  }
  return {
    dot: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    border: "border-amber-500/30",
    label: "中性警惕",
  };
}
