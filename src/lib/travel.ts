export type TravelApps = { left: string; right: string };
export const DEFAULT_TRAVEL_APPS: TravelApps = {
  left: "com.google.android.apps.maps",
  right: "com.spotify.music",
};

export function travelMediaSide(apps: TravelApps): keyof TravelApps {
  const navigation = ["com.google.android.apps.maps", "com.waze"];
  return navigation.includes(apps.right) && !navigation.includes(apps.left) ? "left" : "right";
}

export function swapTravelApps(apps: TravelApps): TravelApps {
  return { left: apps.right, right: apps.left };
}

export function chooseTravelApp(apps: TravelApps, side: keyof TravelApps, pkg: string): TravelApps {
  if (pkg === apps[side === "left" ? "right" : "left"]) return swapTravelApps(apps);
  return { ...apps, [side]: pkg };
}

export function loadTravelApps(): TravelApps {
  try {
    const value: unknown = JSON.parse(localStorage.getItem("livina:travel-apps") ?? "null");
    if (value && typeof value === "object" && "left" in value && "right" in value &&
      typeof value.left === "string" && typeof value.right === "string" &&
      value.left && value.right && value.left !== value.right) {
      return { left: value.left, right: value.right };
    }
  } catch { /* use defaults when device storage is unavailable */ }
  return DEFAULT_TRAVEL_APPS;
}

export function saveTravelApps(apps: TravelApps) {
  try { localStorage.setItem("livina:travel-apps", JSON.stringify(apps)); } catch { /* keep session selection */ }
}