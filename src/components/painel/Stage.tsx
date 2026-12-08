import { useEffect, useRef, useState, type ReactNode } from "react";

/** Lays the panel out on a fixed 1024×600 canvas and scales it to fill any head-unit screen. */
export function Stage({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  useEffect(() => {
    const container = viewport.current;
    if (!container) return;
    const fit = () => setScale(Math.min(container.clientWidth / 1024, container.clientHeight / 600));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    window.addEventListener("resize", fit);
    window.visualViewport?.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
      window.visualViewport?.removeEventListener("resize", fit);
    };
  }, []);
  return (
    <div ref={viewport} className="fixed inset-0 overflow-hidden" style={{ background: "var(--stage-gradient)" }}>
      <div
        className="absolute top-1/2 left-1/2 h-[600px] w-[1024px] text-foreground"
        style={{ transform: `translate(-50%, -50%) scale(${scale ?? 1})`, visibility: scale === null ? "hidden" : "visible", background: "var(--stage-gradient)" }}
      >
        {children}
      </div>
    </div>
  );
}
