import { Map, Music, Navigation, Phone, Radio, Settings as Gear, Youtube } from "lucide-react";
import { Overlay, AppTile } from "./Overlay";
import { useApps } from "./useApps";
import type { Settings } from "@/lib/settings";

type Props = { settings: Settings; onLaunch: (pkg: string, label: string) => void; onSettings: () => void; onClose: () => void };

export function AppsDrawer({ settings, onLaunch, onSettings, onClose }: Props) {
  const { apps, error, native } = useApps(true);
  const icon = (pkg: string) => apps?.find((a) => a.packageName === pkg)?.icon;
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
        <AppTile label="Google Maps" icon={icon("com.google.android.apps.maps")} fallback={<Map {...s} />} onClick={() => onLaunch("com.google.android.apps.maps", "Google Maps")} />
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
        <div className="grid grid-cols-6 gap-4">
          {apps.map((a) => (
            <AppTile key={a.packageName} label={a.label} icon={a.icon} onClick={() => onLaunch(a.packageName, a.label)} />
          ))}
        </div>
      )}
    </Overlay>
  );
}
