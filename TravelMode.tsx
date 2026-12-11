import { useEffect, useState } from "react";
import { ArrowLeftRight, ChevronDown, Home, LayoutGrid, MapPin, Music, Navigation, Pause, Play, SkipBack, SkipForward, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getTravelCapabilities, KNOWN_APPS, launchTravelPair, mediaControl, openAccessibilitySettings, openApp, openMediaPermission, type NowPlaying, type TravelCapabilities } from "@/lib/launcher";
import { chooseTravelApp, DEFAULT_TRAVEL_APPS, loadTravelApps, saveTravelApps, swapTravelApps, travelMediaSide, type TravelApps } from "@/lib/travel";
import { useApps } from "./useApps";

export function TravelMode({ nowPlaying, onClose }: { nowPlaying: NowPlaying | null; onClose: () => void }) {
  const [selection, setSelection] = useState<TravelApps>(DEFAULT_TRAVEL_APPS);
  const [choosing, setChoosing] = useState<keyof TravelApps | null>(null);
  const [capabilities, setCapabilities] = useState<TravelCapabilities | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsAccess, setNeedsAccess] = useState(false);
  const { apps, error } = useApps(true);
  useEffect(() => {
    setSelection(loadTravelApps());
    let alive = true;
    getTravelCapabilities().then((value) => { if (alive) setCapabilities(value); })
      .catch(() => { if (alive) setMessage("Atualize o APK para usar o MODO VIAGEM nesta central."); });
    return () => { alive = false; };
  }, []);

  const available = capabilities?.native ? (apps ?? []) : KNOWN_APPS.filter((app) => !app.packageName.startsWith("@"));
  const label = (pkg: string) => [...available, ...KNOWN_APPS].find((app) => app.packageName === pkg)?.label ?? pkg;
  const change = (next: TravelApps) => { setSelection(next); saveTravelApps(next); };
  const launchOne = async (pkg: string) => {
    if (!capabilities?.native) { setMessage("Os aplicativos reais abrem no APK instalado na central Android."); return; }
    const result = await openApp(pkg, false);
    if (!result.ok) setMessage(result.reason);
  };
  const launchBoth = async () => {
    setBusy(true);
    try {
      const result = await launchTravelPair(selection.left, selection.right);
      setNeedsAccess(result.status === "needs_accessibility");
      setMessage(result.status === "needs_accessibility"
        ? "Para dividir a tela, ative \"Livina Painel · Tela dividida\" em Acessibilidade. Se estiver bloqueado: Info do app → ⋮ → Permitir configurações restritas."
        : result.status === "requested"
        ? "Abertura solicitada ao Android. Se abrir em tela cheia, use Recentes → Tela dividida. A posição dos apps depende da central."
        : result.status === "manual"
          ? "Nesta versão do Android, abra o primeiro app e use Recentes → Tela dividida para escolher o segundo."
          : "Esta central não informa suporte a dois apps simultâneos. Você ainda pode abrir cada app em tela cheia.");
    } catch (err) { setMessage(err instanceof Error ? err.message : "Não foi possível abrir os aplicativos."); }
    finally { setBusy(false); }
  };
  const active = nowPlaying?.active && nowPlaying.title;
  const mediaSide = travelMediaSide(selection);
  const appIcon = (pkg: string) => {
    if (pkg === "com.google.android.apps.maps" || pkg === "com.waze") return Navigation;
    if (pkg === "com.google.android.youtube") return Youtube;
    if (pkg.includes("music")) return Music;
    return LayoutGrid;
  };
  const control = async (action: "toggle" | "next" | "previous") => {
    if (!capabilities?.native) { setMessage("Os controles de música estão disponíveis na central Android."); return; }
    if (nowPlaying && !nowPlaying.permission) { await openMediaPermission(); return; }
    if (!active) { await launchOne(selection[mediaSide]); return; }
    await mediaControl(action);
  };

  return (
    <section className="travel-mode" aria-label="Modo viagem">
      <header className="travel-header">
        <Button variant="ghost" size="icon" className="travel-icon" title="Voltar à tela inicial" aria-label="Voltar à tela inicial" onClick={onClose}><Home /></Button>
        <div className="min-w-0 flex-1"><h1 className="font-display text-base font-bold sm:text-xl">MODO VIAGEM</h1><span className="text-xs text-mist sm:text-sm">Nissan Livina X-Gear</span></div>
        <Button variant="outline" size="icon" className="travel-icon" title="Inverter lados" aria-label="Inverter lados" onClick={() => change(swapTravelApps(selection))}><ArrowLeftRight /></Button>
        <Button className="travel-open" disabled={busy || !capabilities} onClick={() => void launchBoth()}><Play />{busy ? "Abrindo…" : "Abrir par"}</Button>
      </header>

      <div className="travel-panes">
        {(["left", "right"] as const).map((side) => (
          <div key={side} className="travel-pane">
            <div className="flex min-w-0 items-center justify-between gap-2 border-b border-line p-3 sm:p-5">
              <div className="min-w-0"><span className="block text-xs text-mist">{side === "left" ? "ESQUERDA" : "DIREITA"}</span><h2 className="truncate text-base font-bold sm:text-xl">{label(selection[side])}</h2></div>
              <Button variant="ghost" size="icon" className="shrink-0" aria-label={`Escolher app ${side === "left" ? "esquerdo" : "direito"}`} title="Escolher aplicativo" onClick={() => setChoosing(choosing === side ? null : side)}><ChevronDown /></Button>
            </div>
            {choosing === side ? (
              <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-4" aria-label="Aplicativos disponíveis">
                {available.map((app) => <Button key={app.packageName} variant={selection[side] === app.packageName ? "secondary" : "ghost"} className="mb-1 h-12 w-full justify-start overflow-hidden" onClick={() => { change(chooseTravelApp(selection, side, app.packageName)); setChoosing(null); }}>
                  {app.icon ? <img src={app.icon} alt="" className="h-7 w-7 shrink-0 rounded-md" /> : <MapPin className="shrink-0" />}<span className="truncate">{app.label}</span>
                </Button>)}
                {capabilities?.native && !available.length && <p className="p-3 text-sm text-mist">{error ? "Não foi possível listar os apps. Feche e abra o modo novamente." : apps ? "Nenhum app encontrado." : "Buscando apps instalados…"}</p>}
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-3 sm:gap-7 sm:p-6">
                {(() => { const Icon = appIcon(selection[side]); return <Icon className="travel-app-symbol text-cyan" strokeWidth={1} />; })()}
                <div className="w-full text-center"><div className="break-words text-lg font-bold sm:text-3xl">{label(selection[side])}</div></div>
                <Button variant="outline" className="h-auto min-h-12 max-w-full whitespace-normal px-3 py-2 sm:px-6" onClick={() => void launchOne(selection[side])}><Play /><span>Abrir aplicativo</span></Button>
              </div>
            )}
            {side === mediaSide && <div className="travel-player">
              <div className="flex min-w-0 items-center gap-3">
                {active && nowPlaying?.art ? <img src={nowPlaying.art} alt="Capa do álbum" className="travel-art" /> : <div className="travel-art grid place-items-center bg-muted"><Music className="text-cyan" /></div>}
                <div className="min-w-0 flex-1"><div className="truncate text-base font-bold">{active ? nowPlaying?.title : "Nada tocando"}</div><div className="truncate text-sm text-mist">{active ? nowPlaying?.artist : "Tocando agora"}</div></div>
              </div>
              <div className="mt-3 flex items-center justify-center gap-2 sm:gap-5">
                <Button variant="ghost" size="icon" className="travel-icon" title="Faixa anterior" aria-label="Faixa anterior" onClick={() => void control("previous")}><SkipBack /></Button>
                <Button size="icon" className="travel-icon bg-cyan text-navy" title={nowPlaying?.playing ? "Pausar música" : "Tocar música"} aria-label={nowPlaying?.playing ? "Pausar música" : "Tocar música"} onClick={() => void control("toggle")}>{nowPlaying?.playing ? <Pause /> : <Play />}</Button>
                <Button variant="ghost" size="icon" className="travel-icon" title="Próxima faixa" aria-label="Próxima faixa" onClick={() => void control("next")}><SkipForward /></Button>
              </div>
              {capabilities?.native && nowPlaying && !nowPlaying.permission && <Button variant="link" className="h-auto w-full whitespace-normal" onClick={() => void openMediaPermission()}>Permitir acesso à música</Button>}
            </div>}
          </div>
        ))}
      </div>
      {message && <div role="status" className="travel-status"><span>{message}</span>{needsAccess && <Button variant="outline" onClick={() => void openAccessibilitySettings()}>Abrir Acessibilidade</Button>}<Button variant="ghost" size="icon" aria-label="Fechar aviso" onClick={() => setMessage("")}>×</Button></div>}
    </section>
  );
}