import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';

interface LazyChartViewportProps {
  children: ReactNode;
  className?: string;
  height?: number | string;
  rootMargin?: string;
  ariaLabel?: string;
}

export function LazyChartViewport({
  children,
  className = '',
  height,
  rootMargin = '200px 0px',
  ariaLabel,
}: LazyChartViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    if (visible) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  const fallback = (
    <div
      className="w-full h-full rounded-xl bg-[var(--surface-card)]/40 border border-[var(--border-subtle)] flex items-center justify-center text-[11px] text-[var(--text-faint)]"
      aria-busy="true"
    >
      <span>图表按需加载中…</span>
    </div>
  );

  return (
    <div
      ref={containerRef}
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      className={`isolated-chart-box w-full ${className}`}
      style={height !== undefined ? { height: typeof height === 'number' ? `${height}px` : height } : undefined}
    >
      {visible ? <Suspense fallback={fallback}>{children}</Suspense> : fallback}
    </div>
  );
}
