import { useCallback, useEffect, useRef, useState } from "react";
import { Bluetooth, Cloud, CloudFog, CloudLightning, CloudRain, LayoutGrid, MapPin, Music, Navigation, Pause, Play, Radio, SkipBack, SkipForward, Sun, Wifi, Youtube, Home, BriefcaseBusiness, GraduationCap, Mic, NotebookPen, Settings as SettingsIcon } from "lucide-react";
import carImage from "@/assets/livina-cutout.png";
import { LiveMapPanel } from "./LiveMapPanel";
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
import { greeting } from "@/lib/greeting";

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

export function Painel() {
  const now = useNow();
  const [settings, update] = useSettings();
  const gps = useGps();
  const weather = useWeather(gps.coords);
  const [np, setNp] = useNowPlaying();
  const [view, setView] = useState<"home" | "apps" | "settings" | "destinations" | "diary">("home");
  const [starting, setStarting] = useState(true);
  const [turn, setTurn] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const greetedRef = useRef(false);

  const notify = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  // Greet once after the initial load, then again whenever Android resumes
  // the existing activity after the car/head unit wakes up.
  useEffect(() => {
    const sayGreeting = async () => {
      const saved = loadSettings();
      try {
        await speak(greeting(new Date()), saved.voice);
        return true;
      } catch {
        notify("A saudação não saiu. Confira se a voz em português está instalada na central.");
        return false;
      }
    };
    const onForeground = () => {
      if (greetedRef.current) void sayGreeting();
    };
    window.addEventListener("livinaForeground", onForeground);
    const startup = setTimeout(() => setStarting(false), 3000);
    const greetingTimer = setTimeout(() => {
      greetedRef.current = true;
      // Wait for the spoken greeting to finish before starting music; otherwise
      // the startup radio can mask the welcome message on the car speakers.
      void (async () => {
        const spoke = await sayGreeting();
        const saved = loadSettings();
        if (saved.radioOnStart) {
          setTimeout(() => void mediaControl("play"), spoke ? 900 : 2500);
        }
      })();
    }, 5000);
    return () => {
      window.removeEventListener("livinaForeground", onForeground);
      clearTimeout(greetingTimer);
      clearTimeout(startup);
    };
  }, [notify]);

  // Android Back / Home button closes any open screen (sent by MainActivity).
  useEffect(() => {
    const back = () => setView("home");
    window.addEventListener("livinaBack", back);
    return () => window.removeEventListener("livinaBack", back);
  }, []);

  const cockpit = useCockpit(settings, gps, now, notify, () => setView("destinations"));
  useEffect(() => {
    if (cockpit.moving && view !== "home") setView("home");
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
  const openRadio = () => (settings.radio ? void launch(settings.radio) : setView("settings"));
  const dock = [
    { label: "Waze", Icon: Navigation, tint: "text-cyan", run: () => launch(settings.dock.nav) },
    { label: "Maps", Icon: MapPin, tint: "text-blue", run: () => launch("com.google.android.apps.maps") },
    { label: "Spotify", Icon: Music, tint: "text-[oklch(0.75_0.18_150)]", run: () => launch(settings.dock.music) },
    { label: "YouTube", Icon: Youtube, tint: "text-[oklch(0.65_0.22_25)]", run: () => launch(settings.dock.video) },
    { label: "Rádio", Icon: Radio, tint: "text-[oklch(0.8_0.15_80)]", run: openRadio },
    { label: "Apps", Icon: LayoutGrid, tint: "text-silver", run: () => setView("apps") },
  ];
  // Speed arc: 270° of a r=82 circle.
  const C = 2 * Math.PI * 82;
  const arc = C * 0.75;
  const lit = Math.max(6, arc * speedFraction(gps.speed));

  return (
    <>
    <div data-highlight={settings.highlight} data-night={cockpit.night} className={cockpit.moving ? "cockpit driving" : "cockpit"}>
    <Stage>
      <div className="pointer-events-none absolute -right-[20%] -left-[20%] top-[56%] h-[380px] holo-floor" style={{ animation: "grid-move 4s linear infinite" }} />
      <div className="relative flex h-full flex-col">
        {/* Top bar */}
        <div className="flex h-14 items-center justify-between px-8 text-mist">
          <div className="flex items-baseline gap-4">
            <span className="font-display text-[22px] font-bold text-foreground">{time}</span>
            <span className="parked-detail text-[16px] font-semibold">{shortDate}</span>
            <span className="flex items-center gap-1 text-[16px] font-semibold text-cyan">
              <WIcon className="h-4 w-4 self-center" strokeWidth={1.8} />
              {weather ? `${weather.temp}°C` : "--°C"}
            </span>
          </div>
          <div className="flex items-center gap-5 text-cyan">
            <Bluetooth className="h-5 w-5" strokeWidth={1.8} />
            <Wifi className="h-5 w-5" strokeWidth={1.8} />
            <Navigation className={`h-5 w-5 ${gps.state === "denied" ? "opacity-30" : ""}`} strokeWidth={1.8} />
            {settings.voiceEnabled && <span className="max-w-[112px] truncate text-[11px] font-semibold uppercase tracking-wide text-mist" aria-live="polite">{cockpit.voicePhase === "listening" ? "Ouvindo" : cockpit.voicePhase === "processing" ? "Entendendo" : cockpit.voicePhase === "error" ? "Voz indisponível" : "Aguardando"}</span>}
            <Button variant="ghost" size="icon" title={cockpit.listening ? "Ok Livina ouvindo" : "Configurar voz"} aria-label="Configurar voz" onClick={openSettings}><Mic className={cockpit.listening ? "voice-listening" : settings.voiceEnabled ? "text-cyan opacity-70" : "opacity-50"} /></Button>
            <Button variant="ghost" size="icon" className="parked-detail" title="Diário de viagens" aria-label="Diário de viagens" onClick={() => setView("diary")}><NotebookPen /></Button>
            <Button variant="ghost" size="icon" title="Configurações" aria-label="Configurações" onClick={openSettings}><SettingsIcon /></Button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[170px_minmax(0,1fr)_360px] items-center gap-4 px-6">
          {/* Left: holographic speedometer */}
          <div className="flex flex-col items-center">
            <div data-speed={cockpit.alert} className="speed-gauge relative h-[174px] w-[174px]">
              <svg viewBox="0 0 196 196" className="absolute inset-0">
                <circle cx="98" cy="98" r="82" fill="none" stroke="var(--cyan)" strokeOpacity="0.14" strokeWidth="10" strokeDasharray={`${arc} ${C}`} transform="rotate(135 98 98)" strokeLinecap="round" />
                <circle cx="98" cy="98" r="82" fill="none" stroke="var(--speed-color)" strokeWidth="10" strokeDasharray={`${lit} ${C}`} transform="rotate(135 98 98)" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 6px var(--speed-color))", transition: "stroke-dasharray .6s" }} />
                <circle cx="98" cy="98" r="67" fill="none" stroke="var(--blue)" strokeOpacity="0.4" strokeDasharray="2 6" />
              </svg>
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="font-display text-[50px] leading-none font-black">{gps.speed}</div>
                  <div className="mt-1 text-[15px] font-semibold tracking-[0.2em] text-cyan">KM/H</div>
                </div>
              </div>
              {cockpit.alert !== "normal" && <div role="status" className="absolute -bottom-1 left-0 w-full text-center text-[15px] font-bold">Limite {settings.speedLimit} km/h</div>}
            </div>
            <div className="parked-detail mt-2 text-center">
              <div className="text-[12px] tracking-[0.2em] text-mist uppercase">{gps.state === "denied" ? "GPS desativado" : gps.state === "waiting" ? "Aguardando GPS" : `Viagem · máx ${gps.trip.maxKmh}`}</div>
              <div className="font-display text-[22px] font-bold">
                {gps.trip.distanceKm.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km
              </div>
            </div>
          </div>

          {/* Center: 3D car on holo ring */}
          <div className="relative flex h-full min-w-0 flex-col items-center justify-center pb-3" style={{ perspective: "900px" }}>
            <div className="absolute bottom-[42px] h-[76px] w-[340px] rounded-[50%] border-2 border-cyan" style={{ boxShadow: "0 0 40px var(--cyan), inset 0 0 40px var(--cyan)", opacity: 0.85, animation: "ring-pulse 3s ease-in-out infinite" }} />
            <div className="absolute bottom-[58px] h-[48px] w-[270px] rounded-[50%] border border-blue/60" />
            <button
              onClick={openSettings}
              aria-label="Livina X-Gear prata"
              className="relative mb-[12px] h-[218px] w-full max-w-[390px]"
              style={{ ["--ry" as string]: `${turn}deg`, animation: "car-float 5s ease-in-out infinite", transformStyle: "preserve-3d", transition: "transform .8s" }}
            >
              <img
                src={settings.carPhoto ?? carImage}
                alt="Nissan Livina X-Gear 2014 prata"
                fetchPriority="high"
                className="h-full w-full object-contain"
                style={{ transform: turn % 360 === 180 ? "scaleX(-1)" : undefined }}
              />
              {!settings.carPhoto && <img src={carImage} alt="" aria-hidden="true" className={`car-reflection absolute inset-0 h-full w-full object-contain ${starting ? "car-starting" : ""}`} style={{ animationDuration: `${Math.max(1, 7 - gps.speed / 25)}s`, transform: turn % 360 === 180 ? "scaleX(-1)" : undefined }} />}
            </button>
            <div className="parked-detail absolute bottom-[4px] flex items-center gap-1 text-[13px] tracking-[0.2em] text-cyan/70">
              <button aria-label="Girar para a esquerda" onClick={() => setTurn((t) => t - 180)} className="grid h-8 w-8 place-items-center">‹</button>
              360°
              <button aria-label="Girar para a direita" onClick={() => setTurn((t) => t + 180)} className="grid h-8 w-8 place-items-center">›</button>
            </div>
          </div>

          {/* Right: live OpenStreetMap preview + music */}
          <div className="flex h-full min-h-0 flex-col items-end justify-center gap-3">
            <LiveMapPanel coords={gps.coords} gpsState={gps.state} onOpenWaze={() => void launch(settings.dock.nav)} onOpenMaps={() => void launch("com.google.android.apps.maps")} />
            <div className="glass w-full rounded-[22px] p-3">
              <div className="mb-2 text-[12px] tracking-[0.22em] text-cyan uppercase">Tocando agora</div>
              <button onClick={onMusicCard} className="flex w-full items-center gap-3 text-left">
                {hasTrack && np?.art ? (
                  <img src={np.art} alt="" className="h-[48px] w-[48px] shrink-0 rounded-[12px] object-cover" />
                ) : (
                  <span className="grid h-[64px] w-[64px] shrink-0 place-items-center rounded-[12px] bg-muted text-cyan">
                    <Music className="h-7 w-7" strokeWidth={1.4} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] leading-tight font-bold">{hasTrack ? np?.title : np && !np.permission ? "Mostrar música aqui" : "Nada tocando"}</span>
                  <span className="block truncate text-[13px] text-mist">{hasTrack ? np?.artist : np && !np.permission ? "Toque para permitir" : "Toque para abrir o Spotify"}</span>
                </span>
              </button>
              <div className="mt-2 h-[3px] rounded-full bg-muted">
                <div className={`h-full rounded-full bg-cyan ${hasTrack && np?.playing ? "w-[38%]" : "w-0"}`} />
              </div>
              <div className="mt-2 flex items-center justify-between">
                <button onClick={() => void mediaControl("previous")} aria-label="Anterior" className="grid h-10 w-10 place-items-center">
                  <SkipBack className="h-6 w-6" fill="currentColor" strokeWidth={0} />
                </button>
                <button onClick={onPlayPause} aria-label={hasTrack && np?.playing ? "Pausar" : "Tocar"} className="grid h-12 w-12 place-items-center rounded-full bg-cyan text-navy" style={{ boxShadow: "var(--glow)" }}>
                  {hasTrack && np?.playing ? <Pause className="h-6 w-6" fill="currentColor" strokeWidth={0} /> : <Play className="ml-0.5 h-6 w-6" fill="currentColor" strokeWidth={0} />}
                </button>
                <button onClick={() => void mediaControl("next")} aria-label="Próxima" className="grid h-12 w-12 place-items-center">
                  <SkipForward className="h-6 w-6" fill="currentColor" strokeWidth={0} />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="quick-destinations mx-auto mb-1 flex gap-3">{DESTINATIONS.map((name, index) => {
          const Icon = [Home, BriefcaseBusiness, GraduationCap][index] ?? Home;
          return <Button key={name} variant="outline" className="h-11 w-[152px] gap-2 text-[17px]" onClick={() => void cockpit.runDestination(name)}><Icon />{name}</Button>;
        })}</div>
        {/* Floating glass dock */}
        <div className="home-dock glass mx-auto mb-3 flex gap-1 rounded-[24px] p-1.5">
          {dock.map(({ label, Icon, tint, run }) => (
            <button
              key={label}
              onClick={() => void run()}
              className={`flex h-[76px] w-[104px] flex-col items-center justify-center gap-1.5 rounded-[20px] border border-transparent active:border-line active:bg-accent ${label === "Apps" ? "parked-detail" : ""}`}
            >
              <span className={`grid h-10 w-10 place-items-center rounded-full bg-muted ${tint}`}>
                <Icon className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <span className="text-[15px] font-semibold">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {view === "apps" && (
        <AppsDrawer settings={settings} onLaunch={(p) => void launch(p)} onSettings={() => setView("settings")} onClose={() => setView("home")} />
      )}
      {view === "settings" && <SettingsPanel settings={settings} update={update} notify={notify} onClose={() => setView("home")} />}
      {(view === "destinations" || view === "diary") && <PersonalSettings initialTab={view === "diary" ? "diary" : "destinations"} settings={settings} update={update} onClose={() => setView("home")} />}

      {view === "home" && !starting && (cockpit.forecast || cockpit.reminders.length > 0) && <div role="status" className="cockpit-notice absolute left-8 right-8 top-14 truncate text-center text-[15px] text-cyan">{cockpit.forecast || cockpit.reminders.map((r) => `${r.label} próximo`).join(" · ")}</div>}
      {starting && <div className="startup-sequence pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center" aria-label="Partida Livina"><div className="startup-logo font-display text-[42px] font-black text-cyan">LIVINA</div><div className="mt-3 text-[18px] text-silver">X-GEAR · FAMÍLIA {settings.family.toUpperCase()}</div><div className="startup-light mt-8 h-1 w-[320px] bg-cyan" /></div>}

      {toast && (
        <div role="status" className="glass absolute bottom-[110px] left-1/2 z-30 -translate-x-1/2 rounded-full bg-popover px-6 py-3 text-[16px] font-semibold">
          {toast}
        </div>
      )}
    </Stage>
    </div>
    </>
  );
}
