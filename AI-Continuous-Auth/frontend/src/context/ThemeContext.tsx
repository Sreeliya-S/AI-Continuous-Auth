import React, { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

export type Theme = 'dark' | 'light';

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({ theme: 'dark', toggleTheme: () => {} });

function initialTheme(): Theme {
  const stored = localStorage.getItem('theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const root = document.documentElement;
    root.classList.add('theme-transition');
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
    window.setTimeout(() => root.classList.remove('theme-transition'), 350);
  }, []);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

/** Colours for canvas/Chart.js drawing, which can't use CSS classes. */
export function chartPalette(theme: Theme) {
  return theme === 'light'
    ? {
        grid: 'rgba(15, 23, 42, 0.08)',
        tick: '#64748b',
        track: 'rgba(15, 23, 42, 0.08)',
        text: '#0f172a',
        muted: '#64748b',
        tooltipBg: 'rgba(255, 255, 255, 0.97)',
        tooltipTitle: '#0f172a',
        tooltipBody: '#475569',
        tooltipBorder: 'rgba(15, 23, 42, 0.1)',
      }
    : {
        grid: 'rgba(51, 65, 85, 0.3)',
        tick: '#64748b',
        track: 'rgba(51, 65, 85, 0.5)',
        text: '#e2e8f0',
        muted: '#94a3b8',
        tooltipBg: 'rgba(15, 23, 42, 0.9)',
        tooltipTitle: '#e2e8f0',
        tooltipBody: '#94a3b8',
        tooltipBorder: 'rgba(148, 163, 184, 0.1)',
      };
}
