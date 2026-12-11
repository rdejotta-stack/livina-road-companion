import { useEffect, useState } from "react";
import { isNative, listApps, type InstalledApp } from "@/lib/launcher";

let cache: InstalledApp[] | null = null;
let pending: Promise<InstalledApp[]> | null = null;

export function useApps(enabled: boolean) {
  const [apps, setApps] = useState<InstalledApp[] | null>(cache);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!enabled || !isNative()) return;
    let alive = true;
    if (cache) {
      setApps(cache);
      return () => { alive = false; };
    }
    setError(false);
    const request = pending ?? (pending = listApps()
      .then((items) => {
        cache = items;
        return items;
      })
      .finally(() => { pending = null; }));
    request
      .then((items) => { if (alive) setApps(items); })
      .catch(() => { if (alive) setError(true); });
    return () => {
      alive = false;
    };
  }, [enabled]);
  return { apps, error, native: isNative() };
}
