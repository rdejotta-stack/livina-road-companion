import { beforeEach, describe, expect, it, vi } from "vitest";
import { chooseTravelApp, DEFAULT_TRAVEL_APPS, loadTravelApps, saveTravelApps, swapTravelApps, travelMediaSide } from "@/lib/travel";

describe("travel app selection", () => {
  beforeEach(() => localStorage.clear());
  it("starts with Google Maps on the left and Spotify on the right", () => {
    expect(loadTravelApps()).toEqual({ left: "com.google.android.apps.maps", right: "com.spotify.music" });
  });
  it("inverts both apps without losing either selection", () => {
    expect(swapTravelApps(DEFAULT_TRAVEL_APPS)).toEqual({ left: "com.spotify.music", right: "com.google.android.apps.maps" });
  });
  it("moves the player to the media side when the navigation side is inverted", () => {
    expect(travelMediaSide(DEFAULT_TRAVEL_APPS)).toBe("right");
    expect(travelMediaSide(swapTravelApps(DEFAULT_TRAVEL_APPS))).toBe("left");
  });
  it("allows choosing YouTube for the right side", () => {
    expect(chooseTravelApp(DEFAULT_TRAVEL_APPS, "right", "com.google.android.youtube")).toEqual({ left: "com.google.android.apps.maps", right: "com.google.android.youtube" });
  });
  it("keeps different apps when choosing the app from the other side", () => {
    expect(chooseTravelApp(DEFAULT_TRAVEL_APPS, "left", "com.spotify.music")).toEqual(swapTravelApps(DEFAULT_TRAVEL_APPS));
  });
  it("reads back the selected apps after reopening", () => {
    const selected = { left: "com.waze", right: "com.google.android.youtube" };
    saveTravelApps(selected);
    expect(loadTravelApps()).toEqual(selected);
  });
  it("uses defaults for malformed saved preferences", () => {
    localStorage.setItem("livina:travel-apps", '{"left":3,"right":null}');
    expect(loadTravelApps()).toEqual(DEFAULT_TRAVEL_APPS);
  });
});

describe("real apps only", () => {
  it("does not launch a fake pair in the browser", async () => {
    const { launchTravelPair } = await import("@/lib/launcher");
    const open = vi.spyOn(window, "open");
    await expect(launchTravelPair("com.google.android.apps.maps", "com.spotify.music")).rejects.toThrow("APK");
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });
});