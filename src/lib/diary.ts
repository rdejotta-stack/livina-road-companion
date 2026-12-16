export type Journey = { id: string; start: number; end: number; distanceKm: number; durationMs: number; drivingMs?: number; maxKmh: number };
export type JourneyState = { active: Journey | null; lastFix: number; lastMoving: number };
const KEY = "livina:diary:v1";
const ACTIVE = "livina:diary-active:v1";
export const EMPTY_JOURNEY: JourneyState = { active: null, lastFix: 0, lastMoving: 0 };
export function diaryStep(state: JourneyState, at: number, speed: number, distanceKm: number): { state: JourneyState; completed: Journey | null } {
  if (state.active && at - state.lastMoving >= 180000 && (speed < 5 || at - state.lastFix >= 180000)) {
    return { state: speed >= 5 ? diaryStep({ ...EMPTY_JOURNEY }, at, speed, distanceKm).state : { ...EMPTY_JOURNEY }, completed: state.active };
  }
  if (speed < 5 && !state.active) return { state, completed: null };
  const active = state.active ?? { id: String(at), start: at, end: at, distanceKm: 0, durationMs: 0, maxKmh: 0 };
  const gap = state.lastFix ? Math.max(0, at - state.lastFix) : 0;
  return { state: { active: { ...active, end: at, distanceKm: active.distanceKm + Math.max(0, distanceKm), durationMs: active.durationMs + (gap <= 30000 ? gap : 0), drivingMs: (active.drivingMs ?? active.durationMs) + (speed >= 5 && gap <= 30000 ? gap : 0), maxKmh: Math.max(active.maxKmh, speed) }, lastFix: at, lastMoving: speed >= 5 ? at : state.lastMoving }, completed: null };
}
export function averageKmh(journey: Journey) { return journey.durationMs > 0 ? journey.distanceKm / (journey.durationMs / 3600000) : 0; }
export function loadDiary(): Journey[] {
  try { const rows: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(rows) ? rows.filter((r: Journey) => Number.isFinite(r.start) && Number.isFinite(r.distanceKm) && r.distanceKm >= 0) : []; } catch { return []; }
}
export function loadActiveJourney(): JourneyState {
  try { const value = JSON.parse(localStorage.getItem(ACTIVE) ?? "null") as JourneyState | null; return value?.active && Number.isFinite(value.lastMoving) ? value : { ...EMPTY_JOURNEY }; } catch { return { ...EMPTY_JOURNEY }; }
}
export function persistJourney(state: JourneyState, completed: Journey | null) {
  try {
    localStorage.setItem(ACTIVE, JSON.stringify(state));
    if (completed) {
      const rows = loadDiary();
      localStorage.setItem(KEY, JSON.stringify([completed, ...rows.filter((r) => r.id !== completed.id)].slice(0, 1000)));
      window.dispatchEvent(new Event("livina-diary"));
    }
  } catch { /* The ongoing trip remains in memory if device storage is full. */ }
}
export function diaryTotals(rows: Journey[], now: Date) {
  const week = new Date(now); week.setHours(0, 0, 0, 0); week.setDate(week.getDate() - (week.getDay() + 6) % 7);
  const month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const sum = (start: number) => rows.filter((r) => r.start >= start && r.start <= now.getTime()).reduce((n, r) => n + r.distanceKm, 0);
  return { week: sum(week.getTime()), month: sum(month) };
}