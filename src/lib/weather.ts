import { useEffect, useState } from "react";

export type Weather = { temp: number; code: number; at: number };
const KEY = "livina-painel:weather";

export function describeWeather(code: number): { label: string; kind: "sun" | "cloud" | "rain" | "storm" | "fog" } {
  if (code === 0) return { label: "Ensolarado", kind: "sun" };
  if (code <= 2) return { label: "Parcialmente nublado", kind: "cloud" };
  if (code === 3) return { label: "Nublado", kind: "cloud" };
  if (code === 45 || code === 48) return { label: "Neblina", kind: "fog" };
  if (code >= 95) return { label: "Tempestade", kind: "storm" };
  if (code >= 51) return { label: "Chuva", kind: "rain" };
  return { label: "Nublado", kind: "cloud" };
}

export function useWeather(coords: { lat: number; lon: number } | null) {
  const [weather, setWeather] = useState<Weather | null>(null);
  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) ?? "null") as Weather | null;
      if (c) setWeather(c);
    } catch {
      /* none */
    }
  }, []);
  const lat = coords ? coords.lat.toFixed(1) : null;
  const lon = coords ? coords.lon.toFixed(1) : null;
  useEffect(() => {
    if (!lat || !lon) return;
    let stop = false;
    const load = async () => {
      try {
        const r = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`,
        );
        const j = (await r.json()) as { current?: { temperature_2m: number; weather_code: number } };
        if (stop || !j.current) return;
        const w = { temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, at: Date.now() };
        localStorage.setItem(KEY, JSON.stringify(w));
        setWeather(w);
      } catch {
        /* offline: keep cached */
      }
    };
    void load();
    const id = setInterval(load, 20 * 60 * 1000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [lat, lon]);
  return weather;
}
