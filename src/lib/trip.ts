import { useEffect, useRef, useState } from "react";

export type GpsState = "waiting" | "ok" | "denied";
export type Trip = { distanceKm: number; maxKmh: number };

const TRIP_KEY = "livina-painel:trip";

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** km/h from GPS speed (m/s), or derived from two fixes when the device gives none. */
export function speedKmh(
  gpsSpeed: number | null | undefined,
  prev: { lat: number; lon: number; t: number } | null,
  cur: { lat: number; lon: number; t: number },
) {
  if (gpsSpeed != null && gpsSpeed >= 0) return gpsSpeed * 3.6;
  if (!prev || cur.t <= prev.t) return 0;
  return haversineKm(prev, cur) / ((cur.t - prev.t) / 3_600_000);
}

function loadTrip(): Trip {
  try {
    const t = JSON.parse(localStorage.getItem(TRIP_KEY) ?? "") as Trip;
    if (typeof t.distanceKm === "number") return t;
  } catch {
    /* none */
  }
  return { distanceKm: 0, maxKmh: 0 };
}

export function resetTrip() {
  localStorage.setItem(TRIP_KEY, JSON.stringify({ distanceKm: 0, maxKmh: 0 }));
  window.dispatchEvent(new Event("livina-trip-reset"));
}

export function useGps() {
  const [speed, setSpeed] = useState(0);
  const [state, setState] = useState<GpsState>("waiting");
  const [trip, setTrip] = useState<Trip>({ distanceKm: 0, maxKmh: 0 });
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const prev = useRef<{ lat: number; lon: number; t: number } | null>(null);

  useEffect(() => {
    let watchId: string | null = null;
    let cancelled = false;
    setTrip(loadTrip());
    const onReset = () => setTrip(loadTrip());
    window.addEventListener("livina-trip-reset", onReset);

    (async () => {
      const { Geolocation } = await import("@capacitor/geolocation");
      try {
        const perm = await Geolocation.requestPermissions().catch(() => null);
        if (perm && perm.location === "denied") {
          setState("denied");
          return;
        }
        if (cancelled) return;
        watchId = await Geolocation.watchPosition(
          { enableHighAccuracy: true, timeout: 20000, maximumAge: 1000 },
          (pos, err) => {
            if (err || !pos) {
              if (err && /denied|permission/i.test(String(err.message ?? err))) setState("denied");
              return;
            }
            const cur = { lat: pos.coords.latitude, lon: pos.coords.longitude, t: pos.timestamp };
            let kmh = speedKmh(pos.coords.speed, prev.current, cur);
            if (kmh < 2) kmh = 0; // GPS jitter while parked
            setState("ok");
            setSpeed(Math.round(kmh));
            setCoords({ lat: cur.lat, lon: cur.lon });
            const p = prev.current;
            if (p && kmh > 0 && pos.coords.accuracy < 40) {
              const d = haversineKm(p, cur);
              if (d < 1) {
                setTrip((t) => {
                  const next = { distanceKm: t.distanceKm + d, maxKmh: Math.max(t.maxKmh, Math.round(kmh)) };
                  localStorage.setItem(TRIP_KEY, JSON.stringify(next));
                  return next;
                });
              }
            }
            prev.current = cur;
          },
        );
      } catch {
        setState("denied");
      }
    })();

    return () => {
      cancelled = true;
      window.removeEventListener("livina-trip-reset", onReset);
      if (watchId) void import("@capacitor/geolocation").then(({ Geolocation }) => Geolocation.clearWatch({ id: watchId! }));
    };
  }, []);

  return { speed, state, trip, coords };
}
