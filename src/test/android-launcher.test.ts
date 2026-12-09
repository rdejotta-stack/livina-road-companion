import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Android launcher registration", () => {
  it("can be selected as the default Home application", () => {
    const manifest = readFileSync("android/app/src/main/AndroidManifest.xml", "utf8");
    const filters = manifest.match(/<intent-filter>[\s\S]*?<\/intent-filter>/g) ?? [];
    expect(filters.some((filter) =>
      filter.includes('android:name="android.intent.action.MAIN"') &&
      filter.includes('android:name="android.intent.category.HOME"') &&
      filter.includes('android:name="android.intent.category.DEFAULT"'),
    )).toBe(true);
  });
});