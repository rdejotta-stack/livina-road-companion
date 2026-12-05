import { useEffect, useState } from "react";
import { isNative, listApps, type InstalledApp } from "@/lib/launcher";

let cache: InstalledApp[] | null = null;

export function useApps(enabled: boolean) {
  const [apps, setApps] = useState<InstalledApp[] | null>(cache);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled || !isNative()) return;
    let alive = true;
    listApps()
      .then((a) => {
        cache = a;
        if (alive) setApps(a);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return { apps, error, native: isNative() };
}
