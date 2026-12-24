export function fmtUsd(value: number, digits: number = 2): string {
  if (!Number.isFinite(value)) return "--";
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtBillions(value: number, digits: number = 2): string {
  if (!Number.isFinite(value)) return "--";
  return `$${value.toFixed(digits)}B`;
}

export function fmtMillions(value: number, digits: number = 0): string {
  if (!Number.isFinite(value)) return "--";
  return `$${value.toFixed(digits)}M`;
}

export function fmtSignedPct(value: number, digits: number = 2): string {
  if (!Number.isFinite(value)) return "--";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

export function fmtVolume(value: number): string {
  if (!Number.isFinite(value)) return "--";
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return String(value);
}

export function fmtTimeLocal(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("zh-CN", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "--:--:--";
  }
}
