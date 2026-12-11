import { describe, expect, it } from "vitest";
import { greeting } from "@/lib/greeting";

describe("Livina startup greeting", () => {
  it("uses the morning greeting and the configured family", () => {
    expect(greeting(new Date(2026, 0, 1, 8), "Jesus")).toBe(
      "Bom dia, família Jesus. Sistemas da Livina inicializados. Tudo pronto para sua viagem. Às suas ordens.",
    );
  });
  it("changes the greeting by time of day", () => {
    expect(greeting(new Date(2026, 0, 1, 15), "Santos")).toContain("Boa tarde");
    expect(greeting(new Date(2026, 0, 1, 21), "Santos")).toContain("Boa noite");
  });
  it("falls back when the family name is empty", () => {
    expect(greeting(new Date(2026, 0, 1, 8), " ")).toContain("família Santos");
  });
});
