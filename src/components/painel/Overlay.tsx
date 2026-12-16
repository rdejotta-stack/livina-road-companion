import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export function Overlay({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col px-8 pt-6 pb-6" style={{ background: "var(--stage-gradient)" }}>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display text-[26px] font-bold tracking-wider">{title}</h2>
        <Button variant="ghost"
          onClick={onClose}
          aria-label="Fechar"
          className="grid h-14 w-14 place-items-center rounded-full border border-line bg-surface active:bg-accent"
        >
          <X className="h-6 w-6 text-silver" strokeWidth={1.4} />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-none" style={{ WebkitOverflowScrolling: "touch", overscrollBehavior: "contain", touchAction: "pan-y" }}>{children}</div>
    </div>
  );
}

export function AppTile({ label, icon, fallback, onClick }: { label: string; icon?: string | undefined; fallback?: ReactNode; onClick: () => void }) {
  return (
    <Button variant="ghost" aria-label={label} onClick={onClick} style={{ contentVisibility: "auto", containIntrinsicSize: "112px" }} className="flex h-[112px] flex-col items-center justify-center gap-2 app-tile rounded-lg px-2 active:bg-accent">
      {icon ? (
        <img src={icon} alt="" loading="lazy" decoding="async" className="h-12 w-12" />
      ) : (
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-muted text-silver">{fallback ?? label.slice(0, 1)}</span>
      )}
      <span className="w-full truncate text-center text-[15px] font-semibold">{label}</span>
    </Button>
  );
}
