import { useEffect, useState } from "react";
import type { Destination, DestinationName } from "./cockpit";

export function rainInForecast(hourly: { time: string[]; precipitation_probability: number[] }, at: number) {
  const index = hourly.time.findIndex((time) => Date.parse(`${time}Z`) >= at);
  return index >= 0 && (hourly.precipitation_probability[index] ?? 0) >= 60;
}
/** Samples the straight corridor to a configured coordinate, not the Waze/Maps route. */
export function useRouteWeather(coords: { lat: number; lon: number } | null, destination: Destination, name: DestinationName) {
  const [warning, setWarning] = useState("");
  const lat = coords?.lat.toFixed(1), lon = coords?.lon.toFixed(1);
  useEffect(() => {
    setWarning("");
    if (!lat || !lon || !destination.lat.trim() || !destination.lon.trim()) return;
    const target = { lat: Number(destination.lat), lon: Number(destination.lon) };
    if (!Number.isFinite(target.lat) || !Number.isFinite(target.lon) || Math.abs(target.lat) > 90 || Math.abs(target.lon) > 180) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const points = [{ lat: Number(lat), lon: Number(lon) }, { lat: (Number(lat) + target.lat) / 2, lon: (Number(lon) + target.lon) / 2 }, target];
        const results = await Promise.all(points.map(async (point) => {
          const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${point.lat}&longitude=${point.lon}&hourly=precipitation_probability&forecast_days=2&timezone=UTC`, { signal: controller.signal });
          if (!response.ok) return false;
          const json = await response.json() as { hourly?: { time: string[]; precipitation_probability: number[] } };
          return json.hourly ? rainInForecast(json.hourly, Date.now() + 20 * 60000) : false;
        }));
        if (!controller.signal.aborted) setWarning(results.some(Boolean) ? `Chuva prevista na região até ${name} · próxima hora` : "");
      } catch { /* Offline: never invent a forecast. */ }
    };
    void load(); const timer = setInterval(load, 20 * 60000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [lat, lon, destination.lat, destination.lon, name]);
  return warning;
}