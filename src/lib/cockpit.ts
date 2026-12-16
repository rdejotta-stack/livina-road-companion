import { getPosition } from "suncalc";

export const DESTINATIONS = ["Casa", "Trabalho", "Escola"] as const;
export type DestinationName = typeof DESTINATIONS[number];
export type Destination = { address: string; lat: string; lon: string };
export type Highlight = "cyan" | "red" | "purple" | "gold";
export type Reminder = { id: string; label: string; date: string; km: number | null };

export function navigationUrl(destination: Destination, app: string) {
  const address = destination.address.trim();
  const lat = Number(destination.lat), lon = Number(destination.lon);
  const coordinates = destination.lat.trim() !== "" && destination.lon.trim() !== "" && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  if (!address && !coordinates) return null;
  const target = coordinates ? `${lat},${lon}` : address;
  return app === "com.waze"
    ? `https://waze.com/ul?${coordinates ? "ll" : "q"}=${encodeURIComponent(target)}&navigate=yes`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target)}&travelmode=driving`;
}

/** Solar altitude, not a fixed clock: below the visible horizon after sunset. */
export function isNight(date: Date, coords: { lat: number; lon: number } | null) {
  if (!coords) return date.getHours() < 6 || date.getHours() >= 18;
  return getPosition(date, coords.lat, coords.lon).altitude < -0.01454;
}
export function speedAlert(speed: number, limit: number) {
  return limit > 0 && speed > limit ? speed > limit + 10 ? "danger" : "warning" : "normal";
}
export function isMoving(speed: number) { return speed >= 5; }
export function reminderDue(reminder: Reminder, now: Date, odometer: number) {
  const due = reminder.date ? new Date(`${reminder.date}T12:00:00`).getTime() : NaN;
  return (Number.isFinite(due) && due - now.getTime() <= 7 * 86400000)
    || (reminder.km !== null && reminder.km - odometer <= 300);
}

export type VoiceCommand = { kind: "app"; app: "music" | "video" | "nav" } | { kind: "destination"; destination: DestinationName } | { kind: "contact"; name: string };
export function parseVoiceCommand(text: string): VoiceCommand | null {
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const match = text.match(/(?:liga|ligar|ligue)\s+(?:pra|para)(?:\s+a|\s+o)?\s+(.+)/i);
  if (match?.[1]?.trim()) return { kind: "contact", name: match[1].trim() };
  if (/\bspotify\b/.test(normalized)) return { kind: "app", app: "music" };
  if (/\byoutube\b/.test(normalized)) return { kind: "app", app: "video" };
  if (/\b(waze|maps)\b/.test(normalized)) return { kind: "app", app: "nav" };

  for (const destination of DESTINATIONS) if (normalized.includes(destination.toLowerCase())) return { kind: "destination", destination };
  return null;
}