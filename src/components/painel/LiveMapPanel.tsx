import { useMemo, useState } from "react";
import { MapPin, Navigation, LocateFixed } from "lucide-react";

type Coordinates = { lat: number; lon: number } | null;
type Tile = { key: string; src: string; left: number; top: number };

function tilePosition(lat: number, lon: number, zoom: number) {
  const n = 2 ** zoom;
  const x = ((lon + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y = ((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

export function LiveMapPanel({ coords, gpsState, onOpenWaze, onOpenMaps }: {
  coords: Coordinates;
  gpsState: "waiting" | "ok" | "denied";
  onOpenWaze: () => void;
  onOpenMaps: () => void;
}) {
  const [zoom, setZoom] = useState(14);
  const [tileError, setTileError] = useState(false);
  const center = coords ?? { lat: -23.689, lon: -46.564 };
  const tiles = useMemo<Tile[]>(() => {
    const point = tilePosition(center.lat, center.lon, zoom);
    const baseX = Math.floor(point.x);
    const baseY = Math.floor(point.y);
    return Array.from({ length: 9 }, (_, index) => {
      const dx = (index % 3) - 1;
      const dy = Math.floor(index / 3) - 1;
      const x = baseX + dx;
      const y = baseY + dy;
      return {
        key: `${zoom}-${x}-${y}`,
        src: `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`,
        left: 180 + (x - point.x) * 256,
        top: 92 + (y - point.y) * 256,
      };
    });
  }, [center.lat, center.lon, zoom]);

  return (
    <section className="glass w-full overflow-hidden rounded-[22px] p-2" aria-label="Mapa ao vivo">
      <div className="flex h-8 items-center justify-between px-2">
        <span className="flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-cyan"><MapPin className="h-4 w-4" /> MAPA AO VIVO</span>
        <span className="text-[11px] font-semibold text-mist">{gpsState === "ok" ? "GPS ATIVO" : gpsState === "denied" ? "GPS INDISPONÍVEL" : "AGUARDANDO GPS"}</span>
      </div>
      <div className="relative h-[184px] overflow-hidden rounded-[15px] border border-cyan/30 bg-[#dce5e8]">
        {!tileError && tiles.map((tile) => <img key={tile.key} src={tile.src} alt="" draggable={false} onError={() => setTileError(true)} className="pointer-events-none absolute h-[256px] w-[256px] max-w-none select-none" style={{ left: tile.left, top: tile.top }} />)}
        {tileError && <div className="absolute inset-0 grid place-items-center bg-[#17283a] px-6 text-center text-[14px] font-semibold text-white">Mapa indisponível. Confira a conexão com a internet.</div>}
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <span className="block h-4 w-4 rounded-full border-[3px] border-white bg-cyan shadow-[0_1px_8px_#001]" />
          <span className="absolute -inset-2 rounded-full border-2 border-cyan/70" />
        </div>
        <div className="absolute right-2 top-2 z-20 flex flex-col gap-1">
          <button aria-label="Aumentar zoom do mapa" onClick={() => { setTileError(false); setZoom((z) => Math.min(18, z + 1)); }} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-400/60 bg-white/90 text-xl font-bold text-slate-900">+</button>
          <button aria-label="Diminuir zoom do mapa" onClick={() => { setTileError(false); setZoom((z) => Math.max(10, z - 1)); }} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-400/60 bg-white/90 text-xl font-bold text-slate-900">−</button>
        </div>
        <span className="absolute bottom-1 left-2 z-20 rounded bg-white/85 px-1 text-[9px] text-slate-700">© OpenStreetMap</span>
      </div>
      <div className="mt-2 flex gap-2">
        <button onClick={onOpenWaze} className="flex h-9 flex-1 items-center justify-center gap-2 rounded-xl bg-cyan text-[14px] font-bold text-[#06111f]"><Navigation className="h-4 w-4" /> Waze</button>
        <button onClick={onOpenMaps} className="flex h-9 flex-1 items-center justify-center gap-2 rounded-xl border border-cyan/40 bg-white/5 text-[14px] font-bold text-white"><LocateFixed className="h-4 w-4" /> Maps</button>
      </div>
    </section>
  );
}
