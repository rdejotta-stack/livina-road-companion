import { useCallback, useEffect, useState } from "react";
import { DIALER } from "./launcher";
import type { Destination, DestinationName, Highlight, Reminder } from "./cockpit";

export type DockSlot = "nav" | "music" | "video" | "phone";
export type Settings = {
  dock: Record<DockSlot, string>;
  radio: string;
  carPhoto: string | null;
  splitScreen: boolean;
  radioOnStart: boolean;
  family: string;
  voice: "natural" | "grave";
  voiceEnabled: boolean;
  greetingEnabled: boolean;
  autoNight: boolean;
  highlight: Highlight;
  speedLimit: number;
  destinations: Record<DestinationName, Destination>;
  reminders: Reminder[];
  odometer: number;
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
  family: "Santos",
  voice: "grave",
  voiceEnabled: false,
  greetingEnabled: true,
  autoNight: true,
  highlight: "cyan",
  speedLimit: 0,
  destinations: { Casa: { address: "", lat: "", lon: "" }, Trabalho: { address: "", lat: "", lon: "" }, Escola: { address: "", lat: "", lon: "" } },
  reminders: [ { id: "oil", label: "Troca de óleo", date: "", km: null }, { id: "tires", label: "Rodízio de pneus", date: "", km: null }, { id: "ipva", label: "IPVA", date: "", km: null } ],
  odometer: 0,
};

const KEY = "livina-painel:settings";
const listeners = new Set<(s: Settings) => void>();

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...p, dock: { ...DEFAULT_SETTINGS.dock, ...(p.dock ?? {}) }, destinations: { ...DEFAULT_SETTINGS.destinations, ...(p.destinations ?? {}) }, speedLimit: typeof p.speedLimit === "number" && Number.isFinite(p.speedLimit) ? Math.max(0, Math.min(250, p.speedLimit)) : 0 };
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
