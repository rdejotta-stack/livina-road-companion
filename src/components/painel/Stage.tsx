import { useEffect, useState, type ReactNode } from "react";

/** Lays the panel out on a fixed 1024×600 canvas and scales it to fill any head-unit screen. */
export function Stage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1024, window.innerHeight / 600));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div className="fixed inset-0 grid place-items-center overflow-hidden" style={{ background: "var(--stage-gradient)" }}>
      <div
        className="relative h-[600px] w-[1024px] shrink-0 text-foreground"
        style={{ transform: `scale(${scale})`, background: "var(--stage-gradient)" }}
      >
        {children}
      </div>
    </div>
  );
}
