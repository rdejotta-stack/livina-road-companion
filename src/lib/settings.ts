import { useCallback, useEffect, useState } from "react";
import { DIALER } from "./launcher";

export type DockSlot = "nav" | "music" | "video" | "phone";
export type Settings = {
  dock: Record<DockSlot, string>;
  radio: string;
  carPhoto: string | null;
  splitScreen: boolean;
  radioOnStart: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  dock: {
    nav: "com.waze",
    music: "com.spotify.music",
    video: "com.google.android.youtube",
    phone: DIALER,
  },
  radio: "",
  carPhoto: null,
  splitScreen: true,
  radioOnStart: true,
};

const KEY = "livina-painel:settings";
const listeners = new Set<(s: Settings) => void>();

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...p, dock: { ...DEFAULT_SETTINGS.dock, ...(p.dock ?? {}) } };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setState] = useState<Settings>(DEFAULT_SETTINGS);
  useEffect(() => {
    setState(loadSettings());
    listeners.add(setState);
    return () => {
      listeners.delete(setState);
    };
  }, []);
  const update = useCallback((patch: Partial<Settings>) => {
    const next = { ...loadSettings(), ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* photo too large for storage: keep in memory */
    }
    listeners.forEach((l) => l(next));
  }, []);
  return [settings, update] as const;
}
