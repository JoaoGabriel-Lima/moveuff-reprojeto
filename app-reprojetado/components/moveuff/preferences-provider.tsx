"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface Preferences {
  theme: "system" | "light" | "dark";
  density: "comfortable" | "compact";
  contrast: "system" | "standard" | "more";
  textSize: "default" | "large" | "larger";
  showArea: boolean;
  showPlates: boolean;
  showStations: boolean;
  toasts: boolean;
  uiSounds: boolean;
  alertSound: boolean;
  operatorName: string;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "light",
  density: "comfortable",
  contrast: "system",
  textSize: "default",
  showArea: false,
  showPlates: true,
  showStations: true,
  toasts: true,
  uiSounds: true,
  alertSound: true,
  operatorName: "Operador 1",
};

const KEY = "moveuff-prefs";

interface PreferencesContextValue {
  prefs: Preferences;
  setPref: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  reset: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({
  children,
}: Readonly<{ children: ReactNode }>) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(KEY);
      if (stored)
        setPrefs({
          ...DEFAULT_PREFERENCES,
          ...(JSON.parse(stored) as Partial<Preferences>),
        });
    } catch {
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const root = document.documentElement;
    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    const moreContrast = window.matchMedia("(prefers-contrast: more)");
    const apply = () => {
      root.classList.toggle(
        "dark",
        prefs.theme === "dark" || (prefs.theme === "system" && dark.matches),
      );
      const more =
        prefs.contrast === "more" ||
        (prefs.contrast === "system" && moreContrast.matches);
      if (more) root.dataset.contrast = "more";
      else delete root.dataset.contrast;
    };
    apply();
    root.dataset.density = prefs.density;
    if (prefs.textSize === "default") delete root.dataset.textSize;
    else root.dataset.textSize = prefs.textSize;
    dark.addEventListener("change", apply);
    moreContrast.addEventListener("change", apply);
    return () => {
      dark.removeEventListener("change", apply);
      moreContrast.removeEventListener("change", apply);
    };
  }, [loaded, prefs.theme, prefs.density, prefs.contrast, prefs.textSize]);

  const persist = (next: Preferences) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
    }
  };

  const setPref = useCallback<PreferencesContextValue["setPref"]>(
    (key, value) => {
      setPrefs((previous) => {
        const next = { ...previous, [key]: value };
        persist(next);
        return next;
      });
    },
    [],
  );

  const reset = useCallback(() => {
    setPrefs(DEFAULT_PREFERENCES);
    persist(DEFAULT_PREFERENCES);
  }, []);

  const value = useMemo(
    () => ({ prefs, setPref, reset }),
    [prefs, setPref, reset],
  );
  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx)
    throw new Error(
      "usePreferences deve ser usado dentro de PreferencesProvider",
    );
  return ctx;
}
