import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ResolvedTheme = 'dark' | 'light';

interface ThemeContextValue {
  resolvedTheme: ResolvedTheme;
}

const LEGACY_STORAGE_KEY = 'watchlist_theme_pref';

const ThemeContext = createContext<ThemeContextValue>({
  resolvedTheme: 'dark',
});

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(getSystemTheme);

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const syncTheme = () => {
      const next: ResolvedTheme = mq.matches ? 'dark' : 'light';
      setResolvedTheme((prev) => (prev === next ? prev : next));
    };

    syncTheme();

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncTheme);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(syncTheme);
    }

    // Re-sync when returning from background / bfcache on iPhone Safari, PWA, and macOS
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncTheme();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', syncTheme);
    window.addEventListener('focus', syncTheme);

    return () => {
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', syncTheme);
      } else if (typeof mq.removeListener === 'function') {
        mq.removeListener(syncTheme);
      }
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', syncTheme);
      window.removeEventListener('focus', syncTheme);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
  }, [resolvedTheme]);

  const value = useMemo(() => ({ resolvedTheme }), [resolvedTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
