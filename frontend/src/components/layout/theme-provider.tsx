"use client";
import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import { ThemeId, DEFAULT_THEME, getStoredTheme, setStoredTheme } from "@/lib/themes";

interface ThemeContextType {
  theme: ThemeId;
  setTheme: (id: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: DEFAULT_THEME,
  setTheme: () => {},
});

export function useAppTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = getStoredTheme();
    setThemeState(stored);
    applyThemeClass(stored);
  }, []);

  const setTheme = useCallback((id: ThemeId) => {
    setThemeState(id);
    setStoredTheme(id);
    applyThemeClass(id);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <div className={`theme-${mounted ? theme : DEFAULT_THEME}`}>{children}</div>
    </ThemeContext.Provider>
  );
}

function applyThemeClass(id: ThemeId) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.classList.remove("theme-jiwon-1", "theme-jiwon-2", "theme-jiwon-3");
  html.classList.add(`theme-${id}`);
  // jiwon-3 uses dark color scheme
  if (id === "jiwon-3") {
    html.classList.add("dark");
  } else {
    html.classList.remove("dark");
  }
}
