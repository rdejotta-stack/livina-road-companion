import { useCallback, useEffect, useRef, useState } from "react";
import { Bluetooth, Cloud, CloudFog, CloudLightning, CloudRain, LayoutGrid, MapPin, Music, Navigation, Pause, Play, Radio, SkipBack, SkipForward, Sun, Wifi, Youtube, Home, BriefcaseBusiness, GraduationCap, Mic, NotebookPen, Settings as SettingsIcon, Phone, Fuel, Gauge, Route as RouteIcon, Signal, ArrowLeft } from "lucide-react";
import carImage from "@/assets/livina-cutout.png";
import { Stage } from "./Stage";
import { AppsDrawer } from "./AppsDrawer";
import { SettingsPanel } from "./SettingsPanel";
import { loadSettings, useSettings } from "@/lib/settings";
import { useGps } from "@/lib/trip";
import { describeWeather, useWeather } from "@/lib/weather";
import { getNowPlaying, isNative, mediaControl, openApp, openMediaPermission, speak, type NowPlaying } from "@/lib/launcher";
import { Button } from "@/components/ui/button";
import { PersonalSettings } from "./PersonalSettings";
import { useCockpit } from "./useCockpit";
import { DESTINATIONS } from "@/lib/cockpit";
import { greeting, shouldGreet } from "@/lib/greeting";

import { TravelMode } from "./TravelMode";
import { useApps } from "./useApps";
import { VehiclePanel } from "./VehiclePanel";
import { fuelStats, loadFuel, parseFillUp, restDue, suggestedDestination } from "@/lib/fuel";
import { averageKmh, loadActiveJourney } from "@/lib/diary";

const MAX_KMH = 180;
/** Fraction of the speed arc to light up. */
export function speedFraction(kmh: number) {
  return Math.max(0, Math.min(1, kmh / MAX_KMH));
}

export function formatDate(d: Date) {
  const wd = d.toLocaleDateString("pt-BR", { weekday: "long" });
  const month = d.toLocaleDateString("pt-BR", { month: "long" });
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${d.getDate()} de ${month}`;
}


function useNow() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function useNowPlaying() {
  const [np, setNp] = useState<NowPlaying | null>(null);
  useEffect(() => {
    if (!isNative()) return;
    let alive = true;
    const poll = async () => {
      const r = await getNowPlaying();
      if (alive) setNp(r);
    };
    void poll();
    const id = setInterval(poll, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return [np, setNp] as const;
}

function MiniMap({ coords }: { coords: { lat: number; lon: number } | null }) {
  const latest = useRef(coords);
  latest.current = coords;
  const [center, setCenter] = useState<{ lat: number; lon: number } | null>(coords);
  useEffect(() => {
    const refresh = () => {
      if (latest.current) setCenter(latest.current);
    };
    refresh();
    const timer = window.setInterval(refresh, 12000);
    return () => window.clearInterval(timer);
  }, []);
  const mapUrl = center
    ? \`https://maps.google.com/maps?q=\${center.lat.toFixed(5)}%2C\${center.lon.toFixed(5)}&z=16&output=embed\`
    : "https://maps.google.com/maps?q=Sao+Bernardo+do+Campo,+SP&z=12&output=embed";
  return <div className="mini-map-wrap">
    <iframe key={mapUrl} title="Mapa de navegação Google Maps" src={mapUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" tabIndex={-1} aria-hidden="true" />
    {!center && <span className="mini-map-waiting">Aguardando GPS</span>}
  </div>;
}

export function Painel() {
  const now = useNow();
  const [settings, update] = useSettings();
  const gps = useGps();
  const weather = useWeather(gps.coords);
  const [np, setNp] = useNowPlaying();
  const [view, setView] = useState<"home" | "apps" | "settings" | "destinations" | "diary" | "fuel" | "phone" | "road" | "travel">("home");
  const [starting, setStarting] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastGreeting = useRef(0);
  const greetHome = useRef<() => void>(() => undefined);
  const [fuelDraft, setFuelDraft] = useState<{ liters: number; cost: number } | null>(null);
  const lastRest = useRef(0);

  const notify = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const sayGreeting = async () => {
      if (!shouldGreet(lastGreeting.current, Date.now()) || document.visibilityState === "hidden") return;
      lastGreeting.current = Date.now();
      const saved = loadSettings();
      notify(`Olá, Família ${saved.family}!`);
      if (saved.greetingEnabled) {
        try { await speak(greeting(new Date(), saved.family), saved.voice); }
        catch { notify("Instale a voz português (Brasil) na central para ouvir a saudação."); }
      }
    };
    const foreground = () => { void sayGreeting(); };
    greetHome.current = foreground;
    const visible = () => { if (document.visibilityState === "visible") foreground(); };
    window.addEventListener("livinaForeground", foreground);
    document.addEventListener("visibilitychange", visible);
    const startup = setTimeout(() => setStarting(false), 3000);
    const welcome = setTimeout(() => { void sayGreeting().then(() => { if (loadSettings().radioOnStart) void mediaControl("play"); }); }, 1000);
    return () => { clearTimeout(startup); clearTimeout(welcome); window.removeEventListener("livinaForeground", foreground); document.removeEventListener("visibilitychange", visible); };
  }, [notify]);

  const previousView = useRef(view);
  useEffect(() => { if (view === "home" && previousView.current !== "home") greetHome.current(); previousView.current = view; }, [view]);

  // Android Back / Home button closes any open screen (sent by MainActivity).
  useEffect(() => {
    const back = () => setView("home");
    window.addEventListener("livinaBack", back);
    return () => window.removeEventListener("livinaBack", back);
  }, []);

  const cockpit = useCockpit(settings, gps, now, notify, () => setView("destinations"));
  useEffect(() => {
    if (cockpit.moving && ["settings", "destinations", "diary", "fuel"].includes(view)) setView("home");
  }, [cockpit.moving, view]);
  const openSettings = () => cockpit.moving ? notify("Ajustes disponíveis com o carro parado") : setView("settings");

  const launch = useCallback(
    async (pkg: string) => {
      const r = await openApp(pkg, false);
      if (!r.ok) notify(r.reason);
    },
    [notify],
  );

  const time = now ? now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  const w = weather ? describeWeather(weather.code) : null;
  const WIcon = { sun: Sun, cloud: Cloud, rain: CloudRain, storm: CloudLightning, fog: CloudFog }[w?.kind ?? "sun"];

  const hasTrack = !!np?.active && !!np.title;
  const onMusicCard = () => {
    if (np && !np.permission) void openMediaPermission();
    else void launch(np?.packageName ?? settings.dock.music);
  };
  const onPlayPause = () => {
    if (hasTrack) {
      setNp((p) => (p ? { ...p, playing: !p.playing } : p));
      void mediaControl("toggle");
    } else void launch(settings.dock.music);
  };

  const shortDate = now ? `${now.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "").replace(/^./, (c) => c.toUpperCase())}, ${now.getDate()} ${now.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}` : "";
  const openRadio = () => (settings.radio ? void launch(settings.radio) : openSettings());
  const dock = [
    { label: "Waze", Icon: Navigation, pkg: settings.dock.nav, run: () => launch(settings.dock.nav) },
    { label: "Maps", Icon: MapPin, pkg: "com.google.android.apps.maps", run: () => launch("com.google.android.apps.maps") },
    { label: "Spotify", Icon: Music, pkg: settings.dock.music, run: () => launch(settings.dock.music) },
    { label: "YouTube", Icon: Youtube, pkg: settings.dock.video, run: () => launch(settings.dock.video) },
    { label: "Rádio", Icon: Radio, pkg: settings.radio, run: openRadio },
    { label: "Telefone", Icon: Phone, pkg: settings.dock.phone, run: () => setView("phone") },
    { label: "Apps", Icon: LayoutGrid, pkg: "", run: () => setView("apps") },
  ];
  const onNavigationCard = () => {
    const target = settings.destinations[suggested];
    if (target.address.trim() || (target.lat.trim() && target.lon.trim())) {
      void cockpit.runDestination(suggested, "com.google.android.apps.maps");
    } else {
      void launch("com.google.android.apps.maps");
    }
  };
  const { apps: installedApps } = useApps(true);
  const installedIcons = Object.fromEntries((installedApps ?? []).filter(app=>app.icon).map(app=>[app.packageName,app.icon ?? ""]));
  const suggested = suggestedDestination(now ?? new Date());
  const fuel = fuelStats(loadFuel(), gps.totalKm);
  const journey = loadActiveJourney().active;
  useEffect(() => {
    if (journey && restDue(journey.drivingMs ?? journey.durationMs, lastRest.current)) { lastRest.current = journey.drivingMs ?? journey.durationMs; notify("Duas horas de viagem. Faça uma pausa em um local seguro."); void speak("Faça uma pausa em um local seguro.", settings.voice).catch(()=>undefined); }
  }, [journey?.drivingMs, journey?.durationMs, notify, settings.voice]);
  const startCommand = () => {
    if (cockpit.listening || cockpit.voicePhase === "processing") { cockpit.stopVoice(); return; }
    void cockpit.startVoice(undefined, (text) => { const draft=parseFillUp(text); if (!draft) return false; if(cockpit.moving) { notify("Registre o abastecimento com o carro parado"); return true; } setFuelDraft(draft); setView("fuel"); return true; });
  };
  // Speed arc: 270° of a r=82 circle.
  const C = 2 * Math.PI * 82;
  const arc = C * 0.75;
  const lit = Math.max(6, arc * speedFraction(gps.speed));

  return <>
    <div data-highlight={settings.highlight} data-night={cockpit.night} className={cockpit.moving ? "cockpit driving" : "cockpit"} inert={view === "travel"} aria-hidden={view === "travel"}>
      <Stage>
        <div className="cockpit-shell">
          <header className="cockpit-top"><div className="flex items-center gap-3"><span className="brand-symbol">N</span><b>Livina X-Gear</b><span className="text-mist">| MULTIMÍDIA</span></div><div className="flex items-center gap-4 text-silver"><Signal className="size-4"/><Wifi className="size-4"/><Bluetooth className="size-4"/><Button variant="ghost" size="icon" aria-label="Diário de viagens" onClick={()=>setView("diary")}><NotebookPen/></Button><Button variant="ghost" size="icon" aria-label="Configurações" onClick={openSettings}><SettingsIcon/></Button></div></header>
          <div className="cockpit-main">
            <div className="cockpit-left">
              <div className="cockpit-clock">{time || "—:—"}</div><div className="flex items-center gap-4 text-lg text-silver"><span>{shortDate}</span><span className="flex items-center gap-2"><WIcon className="size-5 text-cyan"/>{weather ? `${weather.temp}°C` : "—°C"}</span></div>
              <div className="family-welcome parked-detail">Olá,<br/><strong>Família {settings.family}!</strong></div>
              <div className="flex items-center gap-3"><div data-speed={cockpit.alert} className="speed-gauge relative h-[152px] w-[152px] shrink-0"><svg viewBox="0 0 196 196" className="absolute inset-0"><circle cx="98" cy="98" r="82" fill="none" stroke="var(--cyan)" strokeOpacity="0.18" strokeWidth="7" strokeDasharray={`${arc} ${C}`} transform="rotate(135 98 98)"/><circle cx="98" cy="98" r="82" fill="none" stroke="var(--speed-color)" strokeWidth="7" strokeDasharray={`${lit} ${C}`} transform="rotate(135 98 98)" strokeLinecap="round"/><circle cx="98" cy="98" r="68" fill="none" stroke="var(--blue)" strokeOpacity="0.4" strokeDasharray="2 6"/></svg><div className="absolute inset-0 flex flex-col items-center justify-center"><b className="text-[44px] leading-none" data-testid="speed">{gps.speed}</b><span className="text-sm text-mist">km/h</span></div>{cockpit.alert!=="normal"&&<span className="absolute bottom-0 w-full text-center text-sm">Limite {settings.speedLimit}</span>}</div><div className="space-y-3"><div><span className="text-mist">Viagem</span><b className="block text-xl">{gps.trip.distanceKm.toFixed(1).replace(".",",")} km</b></div><div><span className="text-mist">GPS</span><span className="block text-sm text-cyan">{gps.state==="ok" ? "Conectado" : gps.state==="denied" ? "Permita localização" : "Buscando sinal"}</span></div></div></div>
              <Button variant="outline" className="health-card parked-detail" onClick={()=>{ if(cockpit.moving)return; setView("fuel"); }}><span className="block text-left text-base text-silver">Saúde do Livina</span><span className="health-values"><span><Fuel/><span>Autonomia estimada<b>{fuel.autonomy ?? "—"} km</b></span></span><span><Gauge/><span>Troca de óleo<b>{settings.reminders.find(r=>r.id==="oil")?.km != null ? `${Math.max(0,(settings.reminders.find(r=>r.id==="oil")?.km ?? 0)-settings.odometer)} km` : "Não definida"}</b></span></span></span></Button>
            </div>
            <div className="cockpit-center"><div className="car-ring"/><Button variant="ghost" className="cockpit-car" aria-label="Livina X-Gear prata" onClick={openSettings}><img src={settings.carPhoto ?? carImage} alt="Nissan Livina X-Gear 2014 prata" fetchPriority="high"/></Button><div className="quick-destinations">{DESTINATIONS.map((name,index)=>{const Icon=[Home,BriefcaseBusiness,GraduationCap][index]??Home;return <Button key={name} variant="outline" onClick={()=>void cockpit.runDestination(name)}><Icon/>{name}</Button>;})}</div></div>
            <div className="cockpit-right"><section className="music-card"><div className="mb-4 flex justify-between text-sm text-mist">Tocando agora<Music className="size-5 text-cyan"/></div><Button variant="ghost" className="now-playing" onClick={onMusicCard}>{hasTrack&&np?.art?<img src={np.art} alt="Capa do álbum"/>:<span className="album-empty"><Music/></span>}<span className="min-w-0 text-left"><b className="block truncate text-lg">{hasTrack ? np?.title : "Nada tocando"}</b><span className="block truncate text-base text-mist">{hasTrack ? np?.artist : np&&!np.permission ? "Permitir música no painel" : "Spotify"}</span></span></Button><div className="mt-5 flex items-center justify-around"><Button variant="ghost" size="icon" aria-label="Anterior" onClick={()=>void mediaControl("previous")}><SkipBack/></Button><Button className="play-button" aria-label={hasTrack&&np?.playing ? "Pausar" : "Tocar"} onClick={onPlayPause}>{hasTrack&&np?.playing?<Pause/>:<Play/>}</Button><Button variant="ghost" size="icon" aria-label="Próxima" onClick={()=>void mediaControl("next")}><SkipForward/></Button></div></section>
              <Button variant="outline" className="navigation-card" onClick={onNavigationCard}><span className="navigation-title"><Home className="text-cyan"/>{suggested}</span><span className="navigation-subtitle">{settings.destinations[suggested].address ? "Toque para abrir a rota no Google Maps" : "Toque para abrir o Google Maps"}</span><MiniMap coords={gps.coords}/><span className="navigation-address">{settings.destinations[suggested].address || "Posição atual pelo GPS"}</span></Button>
            </div>
          </div>
          <footer className="cockpit-bottom"><div className="home-dock">{dock.map(({label,Icon,pkg,run})=><Button key={label} variant="ghost" className="dock-button" onClick={()=>void run()}><span className={`dock-symbol dock-${label.toLowerCase()}`}>{installedIcons[pkg]?<img src={installedIcons[pkg]} alt=""/>:<Icon/>}</span><span>{label}</span></Button>)}</div><Button className="mic-button" aria-label={cockpit.listening ? "Parar microfone" : "Comando de voz"} onClick={startCommand}><Mic className={cockpit.listening?"voice-listening":""}/></Button></footer>
        </div>
        {view==="apps"&&<AppsDrawer settings={settings} onLaunch={p=>void launch(p)} onSettings={openSettings} onClose={()=>setView("home")} onVoiceSearch={onText=>void cockpit.startVoice(onText)}/>}
        {view==="settings"&&<SettingsPanel settings={settings} update={update} notify={notify} onClose={()=>setView("home")}/>}
        {(view==="destinations"||view==="diary")&&<PersonalSettings initialTab={view==="diary"?"diary":"destinations"} settings={settings} update={update} onClose={()=>setView("home")}/>}
        {(view==="fuel"||view==="phone")&&<VehiclePanel mode={view} km={gps.totalKm} draft={fuelDraft} onClose={()=>{setView("home");setFuelDraft(null);}} notify={notify}/>}
        {view==="road"&&<div className="road-view"><header className="flex items-center justify-between"><Button variant="outline" onClick={()=>setView("home")}><ArrowLeft/>Tela inicial</Button><h2 className="text-xl">MODO VIAGEM</h2><Button variant="outline" onClick={()=>setView("travel")}><LayoutGrid/>Dividir apps</Button></header><div className="road-speed">{gps.speed}<small>km/h</small></div><div className="road-metrics"><span>Distância<b>{journey?.distanceKm.toFixed(1)??"0.0"} km</b></span><span>Tempo<b>{Math.floor((journey?.durationMs??0)/60000)} min</b></span><span>Média<b>{journey?averageKmh(journey).toFixed(0):"0"} km/h</b></span></div><div className="flex justify-center gap-5">{DESTINATIONS.map(name=><Button key={name} className="h-16 w-48 text-xl" onClick={()=>void cockpit.runDestination(name)}><Navigation/>{name}</Button>)}</div><Button variant="ghost" className="mt-5" onClick={()=>{lastRest.current=journey?.drivingMs??journey?.durationMs??0;notify("Pausa registrada");}}>Registrar descanso</Button></div>}
        {(cockpit.listening||cockpit.voicePhase==="processing"||cockpit.transcript)&&<div className="voice-caption" role="status"><Mic/><span>{cockpit.transcript|| (cockpit.listening ? "Ouvindo…" : "Entendendo…")}</span><Button variant="ghost" size="icon" aria-label="Fechar voz" onClick={cockpit.stopVoice}><Pause/></Button></div>}
        {view==="home"&&!starting&&(cockpit.forecast||cockpit.reminders.length>0)&&<div className="cockpit-notice" role="status">{cockpit.forecast||cockpit.reminders.map(r=>`${r.label} próximo`).join(" · ")}</div>}
        {starting&&<div className="startup-sequence pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center" aria-label="Partida Livina"><div className="startup-logo text-[42px] font-bold text-cyan">LIVINA</div><div className="mt-3 text-xl">X-GEAR · FAMÍLIA {settings.family.toUpperCase()}</div><div className="startup-light mt-8 h-1 w-80 bg-cyan"/></div>}
        {toast&&<div className="cockpit-toast" role="status">{toast}</div>}
      </Stage>
    </div>
    {view==="travel"&&<TravelMode nowPlaying={np} onClose={()=>setView("road")}/>}
  </>;
}
