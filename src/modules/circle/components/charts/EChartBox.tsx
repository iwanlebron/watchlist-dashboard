import { useEffect, useMemo, useRef } from 'react';
import type { ECharts, EChartsCoreOption } from 'echarts/core';
import { useTheme } from '@/context/ThemeContext';

interface EChartBoxProps {
  option: EChartsCoreOption;
  className?: string;
  height?: number | string;
}

const LIGHT_COLOR_MAP: Record<string, string> = {
  '#e2e8f0': '#0f172a',
  '#f8fafc': '#0f172a',
  '#f1f5f9': '#0f172a',
  '#cbd5e1': '#334155',
  '#94a3b8': '#475569',
  '#64748b': '#475569',
  '#334155': '#cbd5e1',
  '#1e293b': '#e2e8f0',
  '#6ee7b7': '#047857',
  '#5eead4': '#0f766e',
  '#34d399': '#059669',
  '#fdba74': '#c2410c',
  '#fcd34d': '#b45309',
  '#fda4af': '#be123c',
  '#7dd3fc': '#0369a1',
  '#67e8f9': '#0e7490',
};

function isDarkColorString(v: string): boolean {
  const s = v.trim().toLowerCase();
  if (s === 'transparent') return false;
  if (/^#0[0-9a-f]{2,7}$/.test(s) || /^#1[0-9a-f]{2,7}$/.test(s)) return true;
  const rgba = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (rgba) {
    const r = Number(rgba[1]);
    const g = Number(rgba[2]);
    const b = Number(rgba[3]);
    return r < 45 && g < 55 && b < 75;
  }
  return false;
}

function adaptOptionForLightTheme(input: unknown, parentKey?: string): unknown {
  if (Array.isArray(input)) return input.map((item) => adaptOptionForLightTheme(item, parentKey));
  if (!input || typeof input !== 'object') return input;

  const src = input as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [k, v] of Object.entries(src)) {
    if (k === 'backgroundColor' && typeof v === 'string' && isDarkColorString(v)) {
      out[k] = parentKey === 'tooltip' ? 'rgba(255, 255, 255, 0.97)' : '#f8fafc';
    } else if (
      k === 'borderColor' &&
      typeof v === 'string' &&
      (v.includes('148, 163, 184') || v.includes('148,163,184') || isDarkColorString(v))
    ) {
      out[k] = 'rgba(15, 23, 42, 0.14)';
    } else if (k === 'color' && typeof v === 'string') {
      const lower = v.trim().toLowerCase();
      if (LIGHT_COLOR_MAP[lower]) {
        out[k] = LIGHT_COLOR_MAP[lower];
      } else if (lower.includes('rgba(148,163,184,0.1') || lower.includes('rgba(148, 163, 184, 0.1')) {
        out[k] = 'rgba(15, 23, 42, 0.08)';
      } else {
        out[k] = v;
      }
    } else {
      out[k] = adaptOptionForLightTheme(v, k);
    }
  }

  // Ensure tooltips always stay readable and confined on mobile screens
  if (parentKey === 'tooltip') {
    out.confine = true;
    out.extraCssText =
      'box-shadow: 0 10px 30px -10px rgba(15, 23, 42, 0.25); backdrop-filter: blur(8px);';
  }

  return out;
}

function ensureConfinedTooltip(option: EChartsCoreOption): EChartsCoreOption {
  const opt = option as Record<string, unknown>;
  if (opt.tooltip && typeof opt.tooltip === 'object' && !Array.isArray(opt.tooltip)) {
    return {
      ...opt,
      tooltip: {
        confine: true,
        ...(opt.tooltip as Record<string, unknown>),
      },
    };
  }
  return option;
}

export function EChartBox({ option, className = '', height = 380 }: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);
  const { resolvedTheme } = useTheme();

  const themedOption = useMemo(() => {
    const base = ensureConfinedTooltip(option);
    return resolvedTheme === 'light'
      ? (adaptOptionForLightTheme(base) as EChartsCoreOption)
      : base;
  }, [option, resolvedTheme]);

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | null = null;

    async function init() {
      const echarts = await import('@circle/lib/echartsLite');
      if (disposed || !containerRef.current) return;

      const instance = echarts.init(containerRef.current, undefined, {
        renderer: 'canvas',
      });
      chartRef.current = instance;
      instance.setOption(themedOption, true);

      observer = new ResizeObserver(() => {
        instance.resize();
      });
      observer.observe(containerRef.current);
    }

    void init();

    return () => {
      disposed = true;
      if (observer) observer.disconnect();
      if (chartRef.current) {
        chartRef.current.dispose();
        chartRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(themedOption, { notMerge: true });
    }
  }, [themedOption]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${className}`}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
    />
  );
}
