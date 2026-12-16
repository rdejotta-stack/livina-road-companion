import { useEffect, useRef, useState } from "react";
import { diaryStep, loadActiveJourney, persistJourney } from "./diary";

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
  // Some head units report 0 m/s even while fresh GPS coordinates are moving.
  // Trust a meaningful GPS speed; otherwise derive speed from consecutive fixes.
  if (gpsSpeed != null && Number.isFinite(gpsSpeed) && gpsSpeed > 0.5) {
    return Math.min(300, gpsSpeed * 3.6);
  }
  if (!prev || cur.t <= prev.t) return 0;
  const elapsedHours = (cur.t - prev.t) / 3_600_000;
  return Math.min(300, haversineKm(prev, cur) / elapsedHours);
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
  const [permissionRetry, setPermissionRetry] = useState(0);
  const [totalKm, setTotalKm] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [state, setState] = useState<GpsState>("waiting");
  const [trip, setTrip] = useState<Trip>({ distanceKm: 0, maxKmh: 0 });
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const prev = useRef<{ lat: number; lon: number; t: number } | null>(null);

  useEffect(() => {
    const retry = () => { if (state === "denied") setPermissionRetry(value => value + 1); };
    window.addEventListener("livinaForeground", retry);
    return () => window.removeEventListener("livinaForeground", retry);
  }, [state]);

  useEffect(() => {
    let watchId: string | null = null;
    let cancelled = false;
    setState("waiting");
    setTrip(loadTrip());
    setTotalKm(Number(localStorage.getItem("livina:gps-total:v1")) || loadTrip().distanceKm);
    let diary = loadActiveJourney();
    const record = (at: number, speed: number, distance: number) => {
      const next = diaryStep(diary, at, speed, distance);
      diary = next.state;
      persistJourney(diary, next.completed);
    };
    const staleGps = setInterval(() => { if (prev.current && Date.now() - prev.current.t > 20000) { setSpeed(0); setState("waiting"); prev.current = null; } }, 5000);
    const parked = setInterval(() => {
      if (diary.active && Date.now() - diary.lastMoving >= 180000) record(Date.now(), 0, 0);
    }, 30000);
    const finishJourney = () => { diary = loadActiveJourney(); };
    window.addEventListener("livina-journey-end", finishJourney);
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
        const id = await Geolocation.watchPosition(
          { enableHighAccuracy: true, timeout: 20000, maximumAge: 1000, minimumUpdateInterval: 1000 },
          (pos, err) => {
            if (cancelled) return;
            if (err || !pos) {
              if (err && /denied|permission/i.test(String(err.message ?? err))) setState("denied");
              return;
            }
            const cur = { lat: pos.coords.latitude, lon: pos.coords.longitude, t: pos.timestamp };
            if (pos.coords.accuracy > 60 || (prev.current && cur.t <= prev.current.t)) return;
            let kmh = speedKmh(pos.coords.speed, prev.current, cur);
            if (kmh < 2) kmh = 0; // GPS jitter while parked
            setState("ok");
            setSpeed(Math.round(kmh));
            setCoords({ lat: cur.lat, lon: cur.lon });
            const p = prev.current;
            let acceptedDistance = 0;
            if (p && cur.t - p.t <= 30000 && kmh > 0 && pos.coords.accuracy < 40) {
              const d = haversineKm(p, cur);
              if (d < 1) {
                acceptedDistance = d;
                setTotalKm(total => { const next = total + d; localStorage.setItem("livina:gps-total:v1", String(next)); return next; });
                setTrip((t) => {
                  const next = { distanceKm: t.distanceKm + d, maxKmh: Math.max(t.maxKmh, Math.round(kmh)) };
                  localStorage.setItem(TRIP_KEY, JSON.stringify(next));
                  return next;
                });
              }
            }
            if (pos.coords.accuracy < 40 && kmh < 300) record(cur.t, Math.round(kmh), acceptedDistance);
            prev.current = cur;
          },
        );
        if (cancelled) await Geolocation.clearWatch({ id }); else watchId = id;
      } catch {
        setState("denied");
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(parked);
      clearInterval(staleGps);
      window.removeEventListener("livina-journey-end", finishJourney);
      window.removeEventListener("livina-trip-reset", onReset);
      const id = watchId;
      if (id) void import("@capacitor/geolocation").then(({ Geolocation }) => Geolocation.clearWatch({ id }));
    };
  }, [permissionRetry]);

  return { speed, state, trip, coords, totalKm };
}
