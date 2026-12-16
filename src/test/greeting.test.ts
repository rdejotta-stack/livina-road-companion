import { describe, expect, it } from "vitest";
import { shouldGreet } from "@/lib/greeting";
describe("foreground welcome cooldown", () => {
  it("greets on the first foreground", () => expect(shouldGreet(0, 1000)).toBe(true));
  it("does not repeat on a return a few seconds later", () => expect(shouldGreet(1000, 6000)).toBe(false));
  it("allows a new welcome after one minute", () => expect(shouldGreet(1000, 61000)).toBe(true));
});
