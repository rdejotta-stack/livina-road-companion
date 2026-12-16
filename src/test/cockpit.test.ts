import { describe, expect, it, beforeEach } from "vitest";
import { DESTINATIONS, isMoving, isNight, navigationUrl, parseVoiceCommand, reminderDue, speedAlert } from "@/lib/cockpit";
import { averageKmh, diaryStep, diaryTotals, EMPTY_JOURNEY, loadActiveJourney, loadDiary, persistJourney, type Journey } from "@/lib/diary";
import { DEFAULT_SETTINGS, loadSettings } from "@/lib/settings";
import { rainInForecast } from "@/lib/route-weather";

beforeEach(() => localStorage.clear());
describe("quick destinations", () => {
  it.each(DESTINATIONS)("opens %s with navigation, not just the map", (name) => {
    const destination = { address: `${name}, São Paulo`, lat: "", lon: "" };
    expect(navigationUrl(destination, "com.waze")).toBe(`https://waze.com/ul?q=${encodeURIComponent(destination.address)}&navigate=yes`);
    expect(navigationUrl(destination, "com.google.android.apps.maps")).toContain(`destination=${encodeURIComponent(destination.address)}&travelmode=driving`);
  });
  it("routes to coordinates and never routes to an unset address", () => {
    expect(navigationUrl({ address: "", lat: "-23.55", lon: "-46.63" }, "com.waze")).toBe("https://waze.com/ul?ll=-23.55%2C-46.63&navigate=yes");
    expect(navigationUrl({ address: "", lat: "", lon: "" }, "com.waze")).toBeNull();
  });
});
describe("Ok Livina commands", () => {
  it("opens the selected music app for Spotify", () => expect(parseVoiceCommand("Ok Livina, toca Spotify")).toEqual({ kind: "app", app: "music" }));
  it("routes home", () => expect(parseVoiceCommand("Ok Livina, leva pra casa")).toEqual({ kind: "destination", destination: "Casa" }));
  it("uses Maria as a contact, not a package", () => expect(parseVoiceCommand("Ok Livina, liga pra Maria")).toEqual({ kind: "contact", name: "Maria" }));
  it("opens apps from natural Portuguese phrases", () => {
    expect(parseVoiceCommand("Ok Livina, abre o Spotify")).toEqual({ kind: "app", app: "music" });
    expect(parseVoiceCommand("por favor, abrir o YouTube")).toEqual({ kind: "app", app: "video" });
    expect(parseVoiceCommand("iniciar Waze")).toEqual({ kind: "app", app: "nav" });
  });
  it("ignores unknown commands", () => expect(parseVoiceCommand("bom dia")).toBeNull());
});
describe("night and driving policies", () => {
  it("uses the solar horizon with GPS", () => {
    const coords = { lat: -23.55, lon: -46.63 };
    expect(isNight(new Date("2026-12-10T15:00:00Z"), coords)).toBe(false);
    expect(isNight(new Date("2026-12-10T23:00:00Z"), coords)).toBe(true);
  });
  it("uses the documented fallback only without GPS", () => {
    expect(isNight(new Date(2026, 11, 10, 17), null)).toBe(false);
    expect(isNight(new Date(2026, 11, 10, 18), null)).toBe(true);
  });
  it("alerts only above the configured speed", () => {
    expect(speedAlert(60, 60)).toBe("normal");
    expect(speedAlert(61, 60)).toBe("warning");
    expect(speedAlert(71, 60)).toBe("danger");
    expect(speedAlert(180, 0)).toBe("normal");
  });
  it("enables enlarged driving controls from 5 km/h", () => { expect(isMoving(4)).toBe(false); expect(isMoving(5)).toBe(true); });
});
describe("stored personal preferences", () => {
  it.each(["cyan", "red", "purple", "gold"])("preserves %s and legacy favorites", (highlight) => {
    localStorage.setItem("livina-painel:settings", JSON.stringify({ highlight, family: "Jesus", dock: { music: "my.music" }, destinations: { Casa: { address: "Rua A, 5", lat: "", lon: "" } } }));
    const settings = loadSettings();
    expect(settings.highlight).toBe(highlight); expect(settings.family).toBe("Jesus");
    expect(settings.dock.music).toBe("my.music"); expect(settings.dock.nav).toBe("com.waze");
    expect(settings.destinations.Casa.address).toBe("Rua A, 5"); expect(settings.destinations.Escola.address).toBe("");
  });
  it("keeps the Santos greeting and voice disabled until consent", () => { expect(DEFAULT_SETTINGS.family).toBe("Santos"); expect(DEFAULT_SETTINGS.voiceEnabled).toBe(false); });
});
describe("journey diary", () => {
  const start = Date.parse("2026-12-10T12:00:00Z");
  it("records distance, duration and mean speed", () => {
    const first = diaryStep(EMPTY_JOURNEY, start, 36, 0);
    const second = diaryStep(first.state, start + 10000, 36, 0.1);
    expect(second.state.active?.distanceKm).toBe(0.1);
    expect(second.state.active?.durationMs).toBe(10000);
    if (!second.state.active) throw new Error("Missing active trip");
    expect(averageKmh(second.state.active)).toBeCloseTo(36);
  });
  it("does not count parked time toward the two-hour driving reminder", () => {
    const first = diaryStep(EMPTY_JOURNEY, start, 36, 0);
    const second = diaryStep(first.state, start + 10000, 36, .1);
    const parked = diaryStep(second.state, start + 20000, 0, 0);
    expect(parked.state.active?.drivingMs).toBe(10000);
    expect(parked.state.active?.durationMs).toBe(20000);
  });
  it("finishes after 3 parked minutes and persists across a restart", () => {
    const moving = diaryStep(EMPTY_JOURNEY, start, 20, 1);
    persistJourney(moving.state, null);
    const result = diaryStep(loadActiveJourney(), start + 180000, 0, 0);
    persistJourney(result.state, result.completed);
    expect(loadDiary()).toHaveLength(1); expect(loadDiary()[0]?.distanceKm).toBe(1);
    expect(loadActiveJourney().active).toBeNull();
  });
  it("does not count hours with the device shut down as travel duration", () => {
    const first = diaryStep(EMPTY_JOURNEY, start, 30, 0);
    const resumed = diaryStep(first.state, start + 3600000, 30, 1);
    expect(resumed.state.active?.durationMs).toBe(0);
    expect(resumed.completed?.start).toBe(start);
    expect(resumed.state.active?.start).toBe(start + 3600000);
  });
  it("totals this Monday-based week and calendar month", () => {
    const row = (date: string, distanceKm: number): Journey => ({ id: date, start: Date.parse(date), end: Date.parse(date), distanceKm, durationMs: 60000, maxKmh: 30 });
    const rows = [row("2026-12-10T10:00:00", 10), row("2026-12-05T10:00:00", 20), row("2026-11-30T10:00:00", 50)];
    expect(diaryTotals(rows, new Date(2026, 11, 10, 12))).toEqual({ week: 10, month: 30 });
  });
});
describe("maintenance and forecast", () => {
  it("warns within 7 days, including overdue reminders", () => {
    const now = new Date(2026, 11, 10, 12);
    expect(reminderDue({ id: "ipva", label: "IPVA", date: "2026-12-17", km: null }, now, 0)).toBe(true);
    expect(reminderDue({ id: "ipva", label: "IPVA", date: "2026-12-18", km: null }, now, 0)).toBe(false);
    expect(reminderDue({ id: "ipva", label: "IPVA", date: "2026-12-01", km: null }, now, 0)).toBe(true);
  });
  it("warns within 300 km of oil and tire maintenance", () => {
    const reminder = { id: "oil", label: "Troca de óleo", date: "", km: 10000 };
    expect(reminderDue(reminder, new Date(), 9700)).toBe(true);
    expect(reminderDue(reminder, new Date(), 9699)).toBe(false);
    expect(reminderDue({ ...reminder, km: null }, new Date(), 10000)).toBe(false);
  });
  it("reports rain only from a real hourly forecast above 60 percent", () => {
    const hourly = { time: ["2026-12-10T12:00", "2026-12-10T13:00"], precipitation_probability: [10, 60] };
    expect(rainInForecast(hourly, Date.parse("2026-12-10T12:20:00Z"))).toBe(true);
    expect(rainInForecast({ ...hourly, precipitation_probability: [10, 59] }, Date.parse("2026-12-10T12:20:00Z"))).toBe(false);
    expect(rainInForecast(hourly, Date.parse("2026-12-11T00:00:00Z"))).toBe(false);
  });
});