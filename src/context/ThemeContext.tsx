import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ResolvedTheme = 'dark' | 'light';
type ThemePreference = ResolvedTheme | null;

interface ThemeContextValue {
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ResolvedTheme) => void;
  cycleTheme: () => void;
}

const STORAGE_KEY = 'watchlist_theme_pref';

const ThemeContext = createContext<ThemeContextValue>({
  resolvedTheme: 'dark',
  setTheme: () => {},
  cycleTheme: () => {},
});

function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return null;
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>(readStoredPreference);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme);

  const resolvedTheme: ResolvedTheme = preference ?? systemTheme;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', onSystemChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setPreference(e.newValue === 'dark' || e.newValue === 'light' ? e.newValue : null);
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mq.removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', resolvedTheme === 'dark' ? '#090d16' : '#f4f6fa');
    }
    const cs = document.querySelector('meta[name="color-scheme"]');
    if (cs) {
      cs.setAttribute('content', preference ?? 'light dark');
    }
  }, [preference, resolvedTheme]);

  const setTheme = useCallback((theme: ResolvedTheme) => {
    const currentSystem = getSystemTheme();
    const nextPref: ThemePreference = theme === currentSystem ? null : theme;
    setPreference(nextPref);
    try {
      if (nextPref === null) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, nextPref);
      }
    } catch {
      // ignore
    }
  }, []);

  const cycleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  const value = useMemo(
    () => ({ resolvedTheme, setTheme, cycleTheme }),
    [resolvedTheme, setTheme, cycleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
