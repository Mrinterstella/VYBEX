"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type VybexTheme = "light" | "dark";
export type VybexThemeMode = "light" | "dark" | "system";

interface ThemeContextValue {
  /** Resolved visual theme applied to the DOM ("light" or "dark"). */
  theme: VybexTheme;
  /** User-selected theme preference ("light", "dark", or "system"). */
  themeMode: VybexThemeMode;
  setTheme: (next: VybexTheme) => void;
  setThemeMode: (next: VybexThemeMode) => void;
  toggleTheme: () => void;
  cycleThemeMode: () => void;
}

const STORAGE_KEY = "vybex_theme";
const MODE_STORAGE_KEY = "vybex_theme_mode";

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  themeMode: "light",
  setTheme: () => {},
  setThemeMode: () => {},
  toggleTheme: () => {},
  cycleThemeMode: () => {},
});

function getSystemTheme(): VybexTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function resolveMode(mode: VybexThemeMode): VybexTheme {
  return mode === "system" ? getSystemTheme() : mode;
}

function applyThemeToDocument(theme: VybexTheme, mode: VybexThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-theme-mode", mode);
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

function persistMode(mode: VybexThemeMode, resolved: VybexTheme) {
  try {
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
    window.localStorage.setItem(STORAGE_KEY, resolved);
  } catch {
    // ignore storage errors
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeModeState] = useState<VybexThemeMode>("light");
  const [theme, setThemeState] = useState<VybexTheme>("light");

  // Initialize saved mode (backwards-compatible with legacy `vybex_theme`)
  useEffect(() => {
    let initialMode: VybexThemeMode = "light";
    try {
      const savedMode = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (savedMode === "light" || savedMode === "dark" || savedMode === "system") {
        initialMode = savedMode;
      } else {
        const legacy = window.localStorage.getItem(STORAGE_KEY);
        if (legacy === "dark" || legacy === "light") {
          initialMode = legacy;
        }
      }
    } catch {
      initialMode = "light";
    }
    const resolved = resolveMode(initialMode);
    setThemeModeState(initialMode);
    setThemeState(resolved);
    applyThemeToDocument(resolved, initialMode);
  }, []);

  // Follow OS colour scheme live while in "system" mode
  useEffect(() => {
    if (themeMode !== "system" || typeof window === "undefined" || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      const resolved = mq.matches ? "dark" : "light";
      setThemeState(resolved);
      applyThemeToDocument(resolved, "system");
      persistMode("system", resolved);
    };
    handleChange();
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", handleChange);
      return () => mq.removeEventListener("change", handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, [themeMode]);

  const setThemeMode = useCallback((next: VybexThemeMode) => {
    const resolved = resolveMode(next);
    setThemeModeState(next);
    setThemeState(resolved);
    applyThemeToDocument(resolved, next);
    persistMode(next, resolved);
  }, []);

  const setTheme = useCallback(
    (next: VybexTheme) => {
      setThemeMode(next);
    },
    [setThemeMode]
  );

  const toggleTheme = useCallback(() => {
    setThemeModeState((prevMode) => {
      const currentResolved = resolveMode(prevMode);
      const next: VybexTheme = currentResolved === "light" ? "dark" : "light";
      setThemeState(next);
      applyThemeToDocument(next, next);
      persistMode(next, next);
      return next;
    });
  }, []);

  const cycleThemeMode = useCallback(() => {
    setThemeModeState((prevMode) => {
      const nextMode: VybexThemeMode =
        prevMode === "light" ? "dark" : prevMode === "dark" ? "system" : "light";
      const resolved = resolveMode(nextMode);
      setThemeState(resolved);
      applyThemeToDocument(resolved, nextMode);
      persistMode(nextMode, resolved);
      return nextMode;
    });
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        themeMode,
        setTheme,
        setThemeMode,
        toggleTheme,
        cycleThemeMode,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useVybexTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
