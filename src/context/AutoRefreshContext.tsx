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

const BACKGROUND_REFRESH_INTERVAL_SEC: AutoRefreshIntervalSec = 120;

interface AutoRefreshSettingsValue {
  intervalSec: AutoRefreshIntervalSec;
  tick: number;
  triggerNow: () => void;
  resetCountdown: () => void;
}

const AutoRefreshSettingsContext = createContext<AutoRefreshSettingsValue | null>(null);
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

export function AutoRefreshProvider({ children }: { children: ReactNode }) {
  const intervalSec: AutoRefreshIntervalSec = BACKGROUND_REFRESH_INTERVAL_SEC;
  const remainingSecRef = useRef<number>(intervalSec);
  const [tick, setTick] = useState<number>(0);

  const resetCountdown = useCallback(() => {
    remainingSecRef.current = intervalSec;
  }, [intervalSec]);

  const triggerNow = useCallback(() => {
    remainingSecRef.current = intervalSec;
    setTick((t) => t + 1);
  }, [intervalSec]);

  useEffect(() => {
    remainingSecRef.current = intervalSec;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (remainingSecRef.current <= 1) {
        remainingSecRef.current = intervalSec;
        setTick((t) => t + 1);
      } else {
        remainingSecRef.current -= 1;
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [intervalSec]);

  const settingsValue = useMemo<AutoRefreshSettingsValue>(
    () => ({
      intervalSec,
      tick,
      triggerNow,
      resetCountdown,
    }),
    [intervalSec, tick, triggerNow, resetCountdown],
  );

  return (
    <AutoRefreshSettingsContext.Provider value={settingsValue}>
      {children}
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
