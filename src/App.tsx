import { lazy, startTransition, Suspense, useEffect, useState } from 'react';
import {
  Activity,
  CircleDollarSign,
  Globe,
  LayoutGrid,
  Lock,
  MessageSquareCode,
  Moon,
  RefreshCw,
  Sun,
  Wallet,
} from 'lucide-react';
import { AuthGate, useAuth } from './components/AuthGate';
import { OverviewHub, type WatchlistRoute } from './components/OverviewHub';
import {
  AUTO_REFRESH_OPTIONS,
  AutoRefreshProvider,
  RouteActiveProvider,
  useAutoRefreshCountdown,
  useAutoRefreshSettings,
  type AutoRefreshIntervalSec,
} from './context/AutoRefreshContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';

const loadPortfolioPage = () =>
  import('./components/PortfolioPage').then((m) => ({ default: m.PortfolioPage }));
const loadCircleDashboard = () =>
  import('./modules/circle/components/DashboardShell').then((m) => ({ default: m.DashboardShell }));
const loadGoogleDashboard = () => import('./modules/google/GoogleDashboard');
const loadTencentDashboard = () =>
  import('./modules/tencent/TencentDashboard').then((m) => ({ default: m.App }));

const PortfolioPage = lazy(loadPortfolioPage);
const CircleDashboard = lazy(loadCircleDashboard);
const GoogleDashboard = lazy(loadGoogleDashboard);
const TencentDashboard = lazy(loadTencentDashboard);

const NAV_ITEMS: Array<{
  id: WatchlistRoute;
  label: string;
  shortLabel: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'overview', label: '自选', shortLabel: '自选', icon: LayoutGrid },
  { id: 'circle', label: 'CRCL', shortLabel: 'CRCL', icon: CircleDollarSign },
  { id: 'google', label: '谷歌', shortLabel: '谷歌', icon: Globe },
  { id: 'tencent', label: '腾讯', shortLabel: '腾讯', icon: MessageSquareCode },
  { id: 'portfolio', label: '我的', shortLabel: '我的', icon: Wallet },
];

const ROUTE_TITLES: Record<WatchlistRoute, string> = {
  overview: '自选总览 · 自选投研终端',
  circle: 'CRCL (Circle) · 自选投研终端',
  google: 'GOOG (Google) · 自选投研终端',
  tencent: '0700.HK (腾讯控股) · 自选投研终端',
  portfolio: '我的持仓 · 自选投研终端',
};

function parseRouteFromHash(): WatchlistRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (hash === 'portfolio' || hash === 'circle' || hash === 'google' || hash === 'tencent') {
    return hash;
  }
  return 'overview';
}

function AutoRefreshControl() {
  const { intervalSec, setIntervalSec, triggerNow } = useAutoRefreshSettings();
  const countdownSec = useAutoRefreshCountdown();
  const enabled = intervalSec > 0;

  return (
    <div
      className="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1 rounded-xl text-xs bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
      title={enabled ? `每 ${intervalSec}s 自动刷新（后台标签页暂停）` : '自动刷新已关闭'}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
          enabled ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
        }`}
      />
      {enabled && (
        <span className="hidden sm:inline text-[11px] text-[var(--text-muted)]">自动</span>
      )}
      <select
        aria-label="自动刷新频率"
        value={intervalSec}
        onChange={(e) => setIntervalSec(Number(e.target.value) as AutoRefreshIntervalSec)}
        className="bg-transparent text-xs font-medium text-[var(--text-primary)] outline-none cursor-pointer tabular-nums"
      >
        {AUTO_REFRESH_OPTIONS.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            className="bg-[var(--surface-card)] text-[var(--text-primary)]"
          >
            {opt.value === 0 ? '手动' : opt.label}
          </option>
        ))}
      </select>
      {enabled && (
        <span className="hidden sm:inline font-mono text-[11px] text-[var(--text-muted)] tabular-nums w-8 text-right">
          {countdownSec}s
        </span>
      )}
      <button
        type="button"
        onClick={triggerNow}
        title="立即刷新当前页面"
        aria-label="立即刷新当前页面"
        className="inline-flex items-center justify-center min-w-[24px] min-h-[24px] p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--accent)] transition cursor-pointer"
      >
        <RefreshCw className="w-3 h-3" aria-hidden="true" />
      </button>
    </div>
  );
}

function ThemeToggleButton() {
  const { resolvedTheme, cycleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={cycleTheme}
      title={isDark ? '切换为浅色' : '切换为深色'}
      aria-label={isDark ? '切换为浅色主题' : '切换为深色主题'}
      className="inline-flex items-center gap-1.5 px-2 py-1.5 sm:px-2.5 min-h-[30px] rounded-xl text-xs font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer"
    >
      {isDark ? (
        <Moon className="w-3.5 h-3.5 text-[var(--accent)]" aria-hidden="true" />
      ) : (
        <Sun className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{isDark ? '深色' : '浅色'}</span>
    </button>
  );
}

function AppShell() {
  const [route, setRoute] = useState<WatchlistRoute>(parseRouteFromHash);
  const [visitedRoutes, setVisitedRoutes] = useState<Record<WatchlistRoute, boolean>>(() => {
    const init = parseRouteFromHash();
    return {
      overview: init === 'overview',
      portfolio: init === 'portfolio',
      circle: init === 'circle',
      google: init === 'google',
      tencent: init === 'tencent',
    };
  });
  const { lockNow } = useAuth();
  const { resetCountdown } = useAutoRefreshSettings();

  useEffect(() => {
    setVisitedRoutes((prev) => (prev[route] ? prev : { ...prev, [route]: true }));
    document.title = ROUTE_TITLES[route];
  }, [route]);

  // Prefetch lazy route JS chunks in background when idle (respecting Save-Data / slow networks)
  useEffect(() => {
    const conn = (navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }).connection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }
    const prefetchAll = () => {
      void loadPortfolioPage();
      void loadCircleDashboard();
      void loadGoogleDashboard();
      void loadTencentDashboard();
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(prefetchAll, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetchAll, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const syncRoute = () => setRoute(parseRouteFromHash());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const navigate = (next: WatchlistRoute) => {
    startTransition(() => {
      setRoute(next);
    });
    resetCountdown();
    const targetHash = next === 'overview' ? '#/' : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <div className="min-h-dvh bg-[var(--surface-bg)] text-[var(--text-primary)] flex flex-col">
      <a href="#main-content" className="skip-link visually-hidden">
        跳转到主要内容
      </a>
      {/* Unified Top Navigation Bar */}
      <header className="sticky top-0 z-40 pt-safe backdrop-blur-xl bg-[var(--surface-glass)] border-b border-[var(--border-subtle)]">
        <div className="max-w-[1440px] mx-auto px-safe sm:px-6 h-13 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="flex items-center gap-2 text-left cursor-pointer shrink-0 min-h-[36px] active:scale-[0.98] transition"
          >
            <span className="w-7 h-7 rounded-xl bg-[var(--accent-soft)] border border-[var(--border-subtle)] flex items-center justify-center" aria-hidden="true">
              <Activity className="w-4 h-4 text-[var(--accent)]" />
            </span>
            <div className="leading-tight">
              <div className="text-[12px] sm:text-sm font-bold tracking-tight text-[var(--text-primary)]">
                自选投研终端
              </div>
            </div>
          </button>

          {/* Desktop Center Nav */}
          <nav
            aria-label="桌面端主导航"
            className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[var(--surface-card)] text-[var(--accent)] shadow-sm border border-[var(--border-subtle)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <AutoRefreshControl />
            <ThemeToggleButton />
            <button
              type="button"
              onClick={() => void lockNow()}
              title="锁定终端"
              aria-label="锁定终端"
              className="inline-flex items-center gap-1.5 px-2 py-1.5 sm:px-2.5 min-h-[30px] rounded-xl text-xs font-medium bg-[var(--surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span className="hidden sm:inline">锁屏</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area (keep visited tabs mounted for instant switching) */}
      <main id="main-content" tabIndex={-1} className="flex-1 pb-24 md:pb-8 focus:outline-none">
        {visitedRoutes.overview && (
          <div className={route === 'overview' ? '' : 'hidden'}>
            <RouteActiveProvider active={route === 'overview'}>
              <OverviewHub onSelect={navigate} />
            </RouteActiveProvider>
          </div>
        )}
        {visitedRoutes.portfolio && (
          <div className={route === 'portfolio' ? '' : 'hidden'}>
            <RouteActiveProvider active={route === 'portfolio'}>
              <Suspense
                fallback={
                  <div className="max-w-[1280px] mx-auto px-4 py-12 flex flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
                    <div className="w-7 h-7 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                    <span>正在加载持仓模块…</span>
                  </div>
                }
              >
                <PortfolioPage onSelect={navigate} />
              </Suspense>
            </RouteActiveProvider>
          </div>
        )}
        {visitedRoutes.circle && (
          <div className={`unified-module-scope ${route === 'circle' ? '' : 'hidden'}`}>
            <RouteActiveProvider active={route === 'circle'}>
              <Suspense
                fallback={
                  <div className="max-w-[1280px] mx-auto px-4 py-12 flex flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
                    <div className="w-7 h-7 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                    <span>正在加载看板模块…</span>
                  </div>
                }
              >
                <CircleDashboard />
              </Suspense>
            </RouteActiveProvider>
          </div>
        )}
        {visitedRoutes.google && (
          <div className={`unified-module-scope ${route === 'google' ? '' : 'hidden'}`}>
            <RouteActiveProvider active={route === 'google'}>
              <Suspense
                fallback={
                  <div className="max-w-[1280px] mx-auto px-4 py-12 flex flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
                    <div className="w-7 h-7 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                    <span>正在加载看板模块…</span>
                  </div>
                }
              >
                <GoogleDashboard />
              </Suspense>
            </RouteActiveProvider>
          </div>
        )}
        {visitedRoutes.tencent && (
          <div className={`unified-module-scope ${route === 'tencent' ? '' : 'hidden'}`}>
            <RouteActiveProvider active={route === 'tencent'}>
              <Suspense
                fallback={
                  <div className="max-w-[1280px] mx-auto px-4 py-12 flex flex-col items-center justify-center gap-3 text-sm text-[var(--text-muted)]">
                    <div className="w-7 h-7 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
                    <span>正在加载看板模块…</span>
                  </div>
                }
              >
                <TencentDashboard />
              </Suspense>
            </RouteActiveProvider>
          </div>
        )}
      </main>

      {/* iPhone / Mobile Bottom Glass Tab Bar */}
      <nav
        aria-label="移动端主导航"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 backdrop-blur-2xl bg-[var(--surface-glass)] border-t border-[var(--border-subtle)] pb-safe px-safe"
      >
        <div className="grid grid-cols-5 max-w-lg mx-auto pt-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] py-1.5 rounded-xl transition active:scale-[0.94] cursor-pointer ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.2]' : 'stroke-[1.75]'}`} aria-hidden="true" />
                <span className="text-[10px] font-semibold tracking-tight">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthGate>
        <AutoRefreshProvider>
          <AppShell />
        </AutoRefreshProvider>
      </AuthGate>
    </ThemeProvider>
  );
}
