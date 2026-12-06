"use client";

import { bind, play, setEnabled, setVolume, unlock, type PlayOptions, type SoundName } from "cuelume";
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { usePreferences } from "./preferences-provider";

const MASTER_VOLUME = 0.6;

interface SoundApi {
  ui: (name: SoundName, options?: PlayOptions) => void;
  previewAlert: () => Promise<void>;
  unlock: () => Promise<boolean>;
}

const SILENT: SoundApi = { ui: () => undefined, previewAlert: async () => undefined, unlock: async () => false };
const SoundContext = createContext<SoundApi>(SILENT);

export const useSound = () => useContext(SoundContext);

export function SoundProvider({ children }: Readonly<{ children: ReactNode }>) {
  const { prefs } = usePreferences();

  useEffect(() => {
    setVolume(MASTER_VOLUME);
    setEnabled(true);
  }, []);

  useEffect(() => {
    if (!prefs.uiSounds) return;
    return bind();
  }, [prefs.uiSounds]);

  const api = useMemo<SoundApi>(
    () => ({
      ui: (name, options) => {
        if (prefs.uiSounds) play(name, { emphasis: "subtle", ...options });
      },
      previewAlert: async () => {
        await unlock();
        play("attention");
      },
      unlock,
    }),
    [prefs.uiSounds],
  );

  return <SoundContext.Provider value={api}>{children}</SoundContext.Provider>;
}
