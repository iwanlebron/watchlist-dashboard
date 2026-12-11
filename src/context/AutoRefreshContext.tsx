import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type AutoRefreshIntervalSec = 30 | 60 | 120 | 300 | 0;

export const AUTO_REFRESH_OPTIONS: Array<{
  value: AutoRefreshIntervalSec;
  label: string;
}> = [
  { value: 30, label: '30s' },
  { value: 60, label: '60s' },
  { value: 120, label: '120s' },
  { value: 300, label: '5m' },
  { value: 0, label: '关闭' },
];

const VALID_INTERVALS = new Set<number>([0, 30, 60, 120, 300]);
const DEFAULT_INTERVAL_SEC: AutoRefreshIntervalSec = 120;
const STORAGE_KEY = 'watchlist_auto_refresh_sec_v1';

interface AutoRefreshSettingsValue {
  intervalSec: AutoRefreshIntervalSec;
  setIntervalSec: (sec: AutoRefreshIntervalSec) => void;
  tick: number;
  triggerNow: () => void;
  resetCountdown: () => void;
}

const AutoRefreshSettingsContext = createContext<AutoRefreshSettingsValue | null>(null);
const AutoRefreshCountdownContext = createContext<number>(DEFAULT_INTERVAL_SEC);
const RouteActiveContext = createContext<boolean>(true);

export function RouteActiveProvider({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  return (
    <RouteActiveContext.Provider value={active}>{children}</RouteActiveContext.Provider>
  );
}

function readInitialInterval(): AutoRefreshIntervalSec {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (VALID_INTERVALS.has(parsed)) {
        return parsed as AutoRefreshIntervalSec;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_INTERVAL_SEC;
}

export function AutoRefreshProvider({ children }: { children: ReactNode }) {
  const [intervalSec, setIntervalSecState] = useState<AutoRefreshIntervalSec>(readInitialInterval);
  const [countdownSec, setCountdownSec] = useState<number>(() => readInitialInterval());
  const [tick, setTick] = useState<number>(0);

  const setIntervalSec = useCallback((next: AutoRefreshIntervalSec) => {
    const safe: AutoRefreshIntervalSec = VALID_INTERVALS.has(next) ? next : DEFAULT_INTERVAL_SEC;
    setIntervalSecState(safe);
    setCountdownSec(safe);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(safe));
    } catch {
      // ignore storage errors
    }
  }, []);

  const resetCountdown = useCallback(() => {
    setCountdownSec(intervalSec);
  }, [intervalSec]);

  const triggerNow = useCallback(() => {
    setTick((t) => t + 1);
    setCountdownSec(intervalSec);
  }, [intervalSec]);

  useEffect(() => {
    setCountdownSec(intervalSec);
    if (intervalSec === 0) return undefined;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setCountdownSec((prev) => {
        if (prev <= 1) {
          setTick((t) => t + 1);
          return intervalSec;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [intervalSec]);

  const settingsValue = useMemo<AutoRefreshSettingsValue>(
    () => ({
      intervalSec,
      setIntervalSec,
      tick,
      triggerNow,
      resetCountdown,
    }),
    [intervalSec, setIntervalSec, tick, triggerNow, resetCountdown],
  );

  return (
    <AutoRefreshSettingsContext.Provider value={settingsValue}>
      <AutoRefreshCountdownContext.Provider value={countdownSec}>
        {children}
      </AutoRefreshCountdownContext.Provider>
    </AutoRefreshSettingsContext.Provider>
  );
}

export function useAutoRefreshSettings(): AutoRefreshSettingsValue {
  const ctx = useContext(AutoRefreshSettingsContext);
  if (!ctx) {
    throw new Error('useAutoRefreshSettings must be used inside AutoRefreshProvider');
  }
  return ctx;
}

export function useAutoRefreshCountdown(): number {
  return useContext(AutoRefreshCountdownContext);
}

export function useOnAutoRefresh(callback: () => void) {
  const { tick } = useAutoRefreshSettings();
  const isActive = useContext(RouteActiveContext);
  const cbRef = useRef(callback);
  cbRef.current = callback;
  const lastTickRef = useRef(tick);

  useEffect(() => {
    if (tick === lastTickRef.current) return;
    lastTickRef.current = tick;
    if (!isActive) return;
    cbRef.current();
  }, [tick, isActive]);
}
