import { useEffect, useMemo, useState } from "react";
import { Map as MapIcon, Mic, Music, Navigation, Phone, Radio, Search, Settings as Gear, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Overlay, AppTile } from "./Overlay";
import { useApps } from "./useApps";
import type { Settings } from "@/lib/settings";

export function filterApps(apps: import("@/lib/launcher").InstalledApp[], query: string) {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
  return apps.filter(app => normalize(app.label).includes(normalize(query.trim())));
}

type Props = { settings: Settings; onLaunch: (pkg: string, label: string) => void; onSettings: () => void; onClose: () => void; onVoiceSearch: (onText: (text: string) => void) => void };

export function AppsDrawer({ settings, onLaunch, onSettings, onClose, onVoiceSearch }: Props) {
  const { apps, error, native } = useApps(true);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(18);
  const icons = useMemo(() => new Map((apps ?? []).map((app) => [app.packageName, app.icon])), [apps]);
  const icon = (pkg: string) => icons.get(pkg);
  const filteredApps = useMemo(() => filterApps(apps ?? [], query), [apps, query]);
  useEffect(() => setVisibleCount(18), [query]);
  const s = { strokeWidth: 1.3, className: "h-6 w-6" };
  return (
    <Overlay title="Apps" onClose={onClose}>
      <div className="mb-3 text-[12px] uppercase tracking-[0.2em] text-mist">Atalhos</div>
      <div className="grid grid-cols-6 gap-4">
        <AppTile
          label="Rádio"
          icon={settings.radio ? icon(settings.radio) : undefined}
          fallback={<Radio {...s} />}
          onClick={() => (settings.radio ? onLaunch(settings.radio, "Rádio") : onSettings())}
        />
        <AppTile label="Waze" icon={icon("com.waze")} fallback={<Navigation {...s} />} onClick={() => onLaunch("com.waze", "Waze")} />
        <AppTile label="Google Maps" icon={icon("com.google.android.apps.maps")} fallback={<MapIcon {...s} />} onClick={() => onLaunch("com.google.android.apps.maps", "Google Maps")} />
        <AppTile label="Spotify" icon={icon("com.spotify.music")} fallback={<Music {...s} />} onClick={() => onLaunch("com.spotify.music", "Spotify")} />
        <AppTile label="YouTube" icon={icon("com.google.android.youtube")} fallback={<Youtube {...s} />} onClick={() => onLaunch("com.google.android.youtube", "YouTube")} />
        <AppTile label="Telefone" fallback={<Phone {...s} />} onClick={() => onLaunch(settings.dock.phone, "Telefone")} />
        <AppTile label="Configurações" fallback={<Gear {...s} />} onClick={onSettings} />
      </div>

      <div className="mt-7 mb-3 text-[12px] uppercase tracking-[0.2em] text-mist">Todos os apps</div>
      {!native ? (
        <p className="text-[15px] font-light text-silver">A lista com todos os apps da central aparece quando o painel está instalado nela.</p>
      ) : error ? (
        <p className="text-[15px] font-light text-silver">Não foi possível ler os apps da central. Feche e abra de novo.</p>
      ) : !apps ? (
        <p className="text-[15px] font-light text-silver">Carregando apps…</p>
      ) : (
        <>
          <label className="mb-4 flex h-12 items-center gap-3 rounded-xl border border-line bg-popover px-4 text-mist">
            <Search className="h-5 w-5 shrink-0" /><Button variant="ghost" size="icon" aria-label="Buscar app por voz" onClick={() => onVoiceSearch(setQuery)}><Mic /></Button>
            <input aria-label="Buscar aplicativo" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar aplicativo..." className="h-full min-w-0 flex-1 bg-transparent text-[17px] text-foreground outline-none placeholder:text-mist" />
          </label>
          {filteredApps.length === 0 ? (
            <p className="py-6 text-center text-[16px] text-mist">Nenhum aplicativo encontrado.</p>
          ) : (
            <div className="grid grid-cols-6 gap-4">
              {filteredApps.slice(0, visibleCount).map((a) => (
                <AppTile key={a.packageName} label={a.label} icon={a.icon} onClick={() => onLaunch(a.packageName, a.label)} />
              ))}
            </div>
          )}
          {filteredApps.length > visibleCount && (
            <Button variant="outline" className="mt-5 h-12 w-full text-[16px]" onClick={() => setVisibleCount((count) => count + 18)}>
              Mostrar mais {Math.min(18, filteredApps.length - visibleCount)} aplicativos
            </Button>
          )}
          <p className="mt-3 text-center text-[13px] text-mist">{Math.min(visibleCount, filteredApps.length)} de {filteredApps.length} aplicativos</p>
        </>
      )}
    </Overlay>
  );
}
