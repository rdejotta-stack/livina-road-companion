import { useCallback, useEffect, useRef, useState } from "react";
import { Cloud, CloudFog, CloudLightning, CloudRain, Columns2, LayoutGrid, Music, Navigation, Pause, Phone, Play, Sun, Youtube } from "lucide-react";
import carImage from "@/assets/livina-prata.jpg";
import { Stage } from "./Stage";
import { AppsDrawer } from "./AppsDrawer";
import { SettingsPanel } from "./SettingsPanel";
import { useSettings } from "@/lib/settings";
import { useGps } from "@/lib/trip";
import { describeWeather, useWeather } from "@/lib/weather";
import { getNowPlaying, isNative, mediaControl, openApp, openMediaPermission, type NowPlaying } from "@/lib/launcher";

const card = "rounded-[32px] border border-line bg-surface";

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
  const [view, setView] = useState<"home" | "apps" | "settings">("home");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Android Back / Home button closes any open screen (sent by MainActivity).
  useEffect(() => {
    const back = () => setView("home");
    window.addEventListener("livinaBack", back);
    return () => window.removeEventListener("livinaBack", back);
  }, []);

  const notify = useCallback((m: string) => {
    setToast(m);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const launch = useCallback(
    async (pkg: string) => {
      const r = await openApp(pkg, settings.splitScreen);
      if (!r.ok) notify(r.reason);
      else if (settings.splitScreen && isNative() && !r.adjacent)
        notify("Sua central não permitiu dividir a tela. O app abriu em tela cheia.");
    },
    [settings.splitScreen, notify],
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

  const icon = { strokeWidth: 1.3, className: "h-6 w-6" };
  const dock = [
    { label: "Navegação", Icon: Navigation, run: () => launch(settings.dock.nav) },
    { label: "Música", Icon: Music, run: () => launch(settings.dock.music) },
    { label: "YouTube", Icon: Youtube, run: () => launch(settings.dock.video) },
    { label: "Telefone", Icon: Phone, run: () => launch(settings.dock.phone) },
    { label: "Apps", Icon: LayoutGrid, run: () => setView("apps") },
  ];

  return (
    <Stage>
      <div className="flex h-full flex-col px-8 pt-7 pb-6">
        <div className="grid min-h-0 flex-1 grid-cols-[200px_1fr_256px] items-stretch gap-6">
          {/* Left: clock, date, split toggle, weather */}
          <div className="flex flex-col pt-2">
            <div className="h-[76px] text-[78px] leading-none font-thin tracking-tight">{time}</div>
            <div className="mt-3 text-[15px] font-light text-silver">{now ? formatDate(now) : ""}</div>
            <button
              onClick={() => {
                update({ splitScreen: !settings.splitScreen });
                notify(settings.splitScreen ? "Tela dividida desligada" : "Tela dividida ligada: o próximo app abre ao lado");
              }}
              aria-pressed={settings.splitScreen}
              className={`mt-6 flex h-12 w-fit items-center gap-2 rounded-full border px-4 text-[13px] ${settings.splitScreen ? "border-transparent bg-silver font-medium text-navy" : "border-line bg-surface font-light text-silver"}`}
            >
              <Columns2 className="h-[18px] w-[18px]" strokeWidth={1.4} />
              Tela dividida
            </button>
            <div className="mt-auto mb-2 flex items-center gap-3">
              <WIcon className="h-9 w-9 text-silver" strokeWidth={1} />
              <div>
                <div className="text-[29px] leading-none font-extralight">{weather ? `${weather.temp}°C` : "--°C"}</div>
                <div className="mt-1 text-[12px] text-mist">{w ? w.label : gps.state === "denied" ? "Sem localização" : "Buscando clima…"}</div>
              </div>
            </div>
          </div>

          {/* Center: car */}
          <div className="flex flex-col items-center justify-center">
            <button
              onClick={() => setView("settings")}
              aria-label="Livina prata, perfil"
              className="relative h-[214px] w-full overflow-hidden rounded-[32px] border border-line"
              style={{ background: "var(--car-card-gradient)" }}
            >
              <img src={settings.carPhoto ?? carImage} alt="Livina prata, perfil" fetchPriority="high" className="h-full w-full object-cover" />
            </button>
            <div className="mt-2 h-px w-3/4" style={{ background: "var(--hairline-gradient)" }} />
            <div className="mt-4 pl-[0.5em] text-[33px] font-thin tracking-[0.5em] text-silver">LIVINA</div>
          </div>

          {/* Right: speed + music */}
          <div className="flex min-h-0 flex-col gap-4">
            <div className={`${card} flex flex-1 flex-col justify-between p-6`}>
              <div>
                <div className="text-[11px] tracking-[0.2em] text-mist uppercase">Velocidade</div>
                <div className="mt-2 text-[12px] font-light text-mist">
                  {gps.state === "denied"
                    ? "GPS desativado"
                    : gps.state === "waiting"
                      ? "Aguardando GPS…"
                      : `Viagem ${gps.trip.distanceKm.toLocaleString("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km · Máx ${gps.trip.maxKmh} km/h`}
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[66px] leading-none font-thin">{gps.speed}</span>
                <span className="text-[15px] font-light text-silver">km/h</span>
              </div>
            </div>
            <div className={`${card} flex items-center gap-3 p-3`}>
              <button onClick={onMusicCard} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                {hasTrack && np?.art ? (
                  <img src={np.art} alt="" className="h-[58px] w-[58px] shrink-0 rounded-[16px] object-cover" />
                ) : (
                  <span className="grid h-[58px] w-[58px] shrink-0 place-items-center rounded-[16px] bg-muted text-silver">
                    <Music className="h-6 w-6" strokeWidth={1.2} />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px]">{hasTrack ? np?.title : np && !np.permission ? "Mostrar música aqui" : "Nada tocando"}</span>
                  <span className="block truncate text-[12px] text-mist">
                    {hasTrack ? np?.artist : np && !np.permission ? "Toque para permitir" : "Toque para abrir"}
                  </span>
                </span>
              </button>
              <button onClick={onPlayPause} aria-label={hasTrack && np?.playing ? "Pausar" : "Tocar"} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-silver text-navy active:bg-foreground">
                {hasTrack && np?.playing ? <Pause className="h-5 w-5" fill="currentColor" strokeWidth={0} /> : <Play className="ml-0.5 h-5 w-5" fill="currentColor" strokeWidth={0} />}
              </button>
            </div>
          </div>
        </div>

        {/* Dock */}
        <div className="mt-5 flex justify-center gap-5">
          {dock.map(({ label, Icon, run }, i) => (
            <button
              key={label}
              onClick={() => void run()}
              className={`flex h-[80px] w-[128px] flex-col items-center justify-center gap-1.5 rounded-[24px] ${i === 0 ? "bg-silver text-navy" : "border border-line bg-surface text-foreground active:bg-accent"}`}
            >
              <Icon {...icon} className={`h-6 w-6 ${i === 0 ? "" : "text-silver"}`} />
              <span className={`text-[13px] ${i === 0 ? "font-medium" : "font-light"}`}>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {view === "apps" && (
        <AppsDrawer settings={settings} onLaunch={(p) => void launch(p)} onSettings={() => setView("settings")} onClose={() => setView("home")} />
      )}
      {view === "settings" && <SettingsPanel settings={settings} update={update} notify={notify} onClose={() => setView("home")} />}

      {toast && (
        <div role="status" className="absolute bottom-[118px] left-1/2 z-30 -translate-x-1/2 rounded-full border border-line bg-popover px-6 py-3 text-[14px] font-light shadow-lg">
          {toast}
        </div>
      )}
    </Stage>
  );
}
