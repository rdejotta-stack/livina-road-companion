import { describe, expect, it } from "vitest";
import { haversineKm, speedKmh } from "@/lib/trip";
import { formatDate, speedFraction } from "@/components/painel/Painel";
import { greeting } from "@/lib/greeting";

describe("painel rules", () => {
  it("converts GPS speed from m/s to km/h", () => {
    expect(speedKmh(10, null, { lat: 0, lon: 0, t: 0 })).toBeCloseTo(36);
  });
  it("derives speed from two fixes when GPS gives none", () => {
    const a = { lat: -23.55, lon: -46.63, t: 0 };
    const b = { lat: -23.55 + 0.009, lon: -46.63, t: 36_000 }; // ~1 km in 36 s
    expect(speedKmh(null, a, b)).toBeGreaterThan(95);
    expect(speedKmh(null, a, b)).toBeLessThan(105);
  });
  it("measures ~111 km per degree of latitude", () => {
    expect(haversineKm({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(111.2, 0);
  });
  it("writes the date like the design", () => {
    expect(formatDate(new Date(2026, 11, 5))).toBe("Sábado, 5 de dezembro");
  });
  it("fills the speed arc up to 180 km/h", () => {
    expect(speedFraction(90)).toBe(0.5);
    expect(speedFraction(250)).toBe(1);
    expect(speedFraction(0)).toBe(0);
  });
  it("greets by time of day", () => {
    expect(greeting(new Date(2026, 0, 1, 8))).toMatch(/^Bom dia, família Santos/);
    expect(greeting(new Date(2026, 0, 1, 14))).toMatch(/^Boa tarde, família Santos/);
    expect(greeting(new Date(2026, 0, 1, 21))).toMatch(/^Boa noite, família Santos/);
    expect(greeting(new Date(2026, 0, 1, 3))).toMatch(/^Boa noite/);
  });
});
