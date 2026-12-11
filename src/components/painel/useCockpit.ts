import { useEffect, useRef, useState } from "react";
import { dialContact, alertBeep, listenVoice, navigateTo, openApp } from "@/lib/launcher";
import { isMoving, isNight, navigationUrl, parseVoiceCommand, reminderDue, speedAlert, type DestinationName } from "@/lib/cockpit";
import { useRouteWeather } from "@/lib/route-weather";
import type { Settings } from "@/lib/settings";

export function useCockpit(settings: Settings, gps: { speed: number; coords: { lat: number; lon: number } | null }, now: Date | null, notify: (message: string) => void, configureDestination: () => void) {
  const [destination, setDestination] = useState<DestinationName>("Casa");
  const [listening, setListening] = useState(false);
  const lastBeep = useRef(0);
  const voiceArmedUntil = useRef(0);
  const current = useRef({ settings, notify, configureDestination });
  current.current = { settings, notify, configureDestination };
  const runDestination = async (name: DestinationName) => {
    const url = navigationUrl(current.current.settings.destinations[name], current.current.settings.dock.nav);
    if (!url) { current.current.notify(`Cadastre o endereço de ${name}`); current.current.configureDestination(); return; }
    setDestination(name);
    try { await navigateTo(url, current.current.settings.dock.nav); } catch (error) { current.current.notify(error instanceof Error ? error.message : "Não foi possível abrir o destino"); }
  };
  const destinationRunner = useRef(runDestination); destinationRunner.current = runDestination;
  const alert = speedAlert(gps.speed, settings.speedLimit);
  useEffect(() => {
    if (alert === "normal") { lastBeep.current = 0; return; }
    if (Date.now() - lastBeep.current >= 30000) { lastBeep.current = Date.now(); void alertBeep(); }
  }, [alert, gps.speed]);
  useEffect(() => {
    if (!settings.voiceEnabled) { setListening(false); return; }
    let cancelled = false;
    let stop: (() => void) | undefined;
    void listenVoice((text) => {
        const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const wake = /(?:ok(?:ay)?|o\s+que|ei|hey|ola)?[\s,]*livin(?:a|ia)\b/i.test(normalized);
        if (!wake && Date.now() > voiceArmedUntil.current) return;
        voiceArmedUntil.current = Date.now() + 10000;
        const command = parseVoiceCommand(text);
        if (!command) {
          current.current.notify(`Ouvi "${text}", mas não reconheci o comando. Tente: "Ok Livina, abre Spotify".`);
          return;
        }
        voiceArmedUntil.current = 0;
        if (command.kind === "destination") void destinationRunner.current(command.destination);
        else if (command.kind === "contact") void dialContact(command.name).catch((e: unknown) => current.current.notify(e instanceof Error ? e.message : "Não foi possível abrir o contato"));
        else void openApp(current.current.settings.dock[command.app], false).then((result) => { if (!result.ok) current.current.notify(result.reason); });
      }, (active, error) => { if (!cancelled) { setListening(active); if (error) current.current.notify(error); } })
        .then((cleanup) => { if (cancelled) cleanup(); else stop = cleanup; })
        .catch((error: unknown) => { if (!cancelled) current.current.notify(error instanceof Error ? error.message : "Reconhecimento indisponível"); });
    return () => { cancelled = true; stop?.(); };
  }, [settings.voiceEnabled]);
  const forecast = useRouteWeather(gps.coords, settings.destinations[destination], destination);
  const reminders = now ? settings.reminders.filter((r) => reminderDue(r, now, settings.odometer)) : [];
  return { night: !!now && settings.autoNight && isNight(now, gps.coords), moving: isMoving(gps.speed), alert, listening, forecast, reminders, runDestination };
}