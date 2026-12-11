import { useMemo, useState } from "react";
import { MapPin, Navigation, LocateFixed } from "lucide-react";

type Coordinates = { lat: number; lon: number } | null;

export function LiveMapPanel({
  coords,
  gpsState,
  onOpenWaze,
  onOpenMaps,
}: {
  coords: Coordinates;
  gpsState: "waiting" | "ok" | "denied";
  onOpenWaze: () => void;
  onOpenMaps: () => void;
}) {
  const [zoom, setZoom] = useState(15);
  const center = useMemo(() => ({
    lat: coords ? Number(coords.lat.toFixed(3)) : -23.689,
    lon: coords ? Number(coords.lon.toFixed(3)) : -46.564,
  }), [coords?.lat == null ? null : Number(coords.lat.toFixed(3)), coords?.lon == null ? null : Number(coords.lon.toFixed(3))]);
  const span = 0.018 * Math.pow(2, 15 - zoom);
  const bbox = [
    center.lon - span,
    center.lat - span * 0.62,
    center.lon + span,
    center.lat + span * 0.62,
  ].join(",");
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${center.lat}%2C${center.lon}`;

  return (
    <section className="glass w-full overflow-hidden rounded-[22px] p-2" aria-label="Mapa ao vivo">
      <div className="flex h-8 items-center justify-between px-2">
        <span className="flex items-center gap-2 text-[12px] font-bold tracking-[0.16em] text-cyan">
          <MapPin className="h-4 w-4" /> MAPA AO VIVO
        </span>
        <span className="text-[11px] font-semibold text-mist">
          {gpsState === "ok" ? "GPS ATIVO" : gpsState === "denied" ? "GPS INDISPONÍVEL" : "AGUARDANDO GPS"}
        </span>
      </div>
      <div className="relative h-[208px] overflow-hidden rounded-[15px] border border-cyan/30 bg-[#101b2b]">
        <iframe
          key={mapUrl}
          title="Mapa interativo OpenStreetMap"
          src={mapUrl}
          className="h-full w-full border-0"
          loading="eager"
          referrerPolicy="no-referrer"
          allow="geolocation"
        />
        <div className="absolute right-2 top-2 flex flex-col gap-1">
          <button aria-label="Aumentar zoom do mapa" onClick={() => setZoom((z) => Math.min(18, z + 1))} className="grid h-9 w-9 place-items-center rounded-lg border border-cyan/40 bg-[#071321]/90 text-xl font-bold text-white">+</button>
          <button aria-label="Diminuir zoom do mapa" onClick={() => setZoom((z) => Math.max(11, z - 1))} className="grid h-9 w-9 place-items-center rounded-lg border border-cyan/40 bg-[#071321]/90 text-xl font-bold text-white">−</button>
        </div>
      </div>
      <div className="mt-2 flex gap-2">
        <button onClick={onOpenWaze} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-cyan text-[14px] font-bold text-[#06111f]">
          <Navigation className="h-4 w-4" /> Waze
        </button>
        <button onClick={onOpenMaps} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-cyan/40 bg-white/5 text-[14px] font-bold text-white">
          <LocateFixed className="h-4 w-4" /> Maps
        </button>
      </div>
    </section>
  );
}
