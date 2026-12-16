export const TANK_LITERS = 50;
export type FillUp = { id: string; at: number; liters: number; cost: number; km: number; full: boolean };
const KEY = "livina:fuel:v1";
export function loadFuel(): FillUp[] {
  try { const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(value) ? value.filter((row: FillUp) => row && Number.isFinite(row.km) && row.liters > 0 && Number.isFinite(row.cost)) : []; } catch { return []; }
}
export function saveFuel(row: FillUp) {
  if (!(row.liters > 0 && row.liters <= TANK_LITERS && row.cost >= 0 && Number.isFinite(row.km))) throw new Error("Confira litros (até 50), valor e quilometragem.");
  localStorage.setItem(KEY, JSON.stringify([row, ...loadFuel()]));
  window.dispatchEvent(new Event("livina-fuel"));
}
/** Full-to-full measurement includes every intervening partial fill. */
export function fuelStats(rows: FillUp[], km: number) {
  const ordered = [...rows].sort((a,b) => a.at - b.at);
  let anchor: FillUp | null = null, liters = 0, measuredLiters = 0, measuredKm = 0;
  for (const row of ordered) {
    if (anchor) liters += row.liters;
    if (!row.full) continue;
    if (anchor && row.km > anchor.km) { measuredKm += row.km - anchor.km; measuredLiters += liters; }
    anchor = row; liters = 0;
  }
  const consumption = measuredLiters > 0 ? measuredKm / measuredLiters : null;
  const lastFull = [...ordered].reverse().find((row) => row.full);
  const added = lastFull ? ordered.filter((row) => row.at > lastFull.at).reduce((sum,row) => sum + row.liters, 0) : 0;
  const remaining = consumption && lastFull && km >= lastFull.km ? Math.max(0, Math.min(TANK_LITERS, TANK_LITERS + added - (km-lastFull.km)/consumption)) : null;
  return { consumption, autonomy: remaining !== null && consumption ? Math.round(remaining * consumption) : null };
}
export function suggestedDestination(date: Date) { return date.getHours() >= 5 && date.getHours() < 12 ? "Trabalho" as const : "Casa" as const; }
export function restDue(drivingMs: number, lastRestMs: number) { return drivingMs - lastRestMs >= 2 * 3600000; }
export function parseFillUp(text: string) {
  const match = text.match(/(?:abasteci|abastecer|abastecimento)\s+(\d+(?:[.,]\d+)?)\s+litros?(?:\s+(?:por|e|no valor de)\s+(\d+(?:[.,]\d+)?)\s*(?:reais)?)?/i);
  if (!match?.[1]) return null;
  return { liters: Number(match[1].replace(",", ".")), cost: Number((match[2] ?? "0").replace(",", ".")) };
}
