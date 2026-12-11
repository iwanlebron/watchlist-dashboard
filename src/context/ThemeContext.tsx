import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type ResolvedTheme = 'dark' | 'light';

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

function getInitialTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    document.documentElement.style.colorScheme = resolvedTheme;
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', resolvedTheme === 'dark' ? '#090d16' : '#f4f6fa');
    }
  }, [resolvedTheme]);

  const setTheme = (theme: ResolvedTheme) => {
    setResolvedTheme(theme);
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  };

  const cycleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const value = useMemo(
    () => ({ resolvedTheme, setTheme, cycleTheme }),
    [resolvedTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
