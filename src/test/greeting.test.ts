import { describe, expect, it } from "vitest";
import { greeting } from "@/lib/greeting";

describe("Livina startup greeting", () => {
  it("uses the requested fixed Portuguese greeting", () => {
    expect(greeting(new Date(2026, 0, 1, 8), "Jesus")).toBe("Olá, Roberto. Estou ouvindo.");
    expect(greeting(new Date(2026, 0, 1, 21), "Santos")).toBe("Olá, Roberto. Estou ouvindo.");
  });
});
