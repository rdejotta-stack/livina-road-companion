import { useEffect, useRef, useState } from "react";
import { dialContact, alertBeep, listenVoice, navigateTo, openApp, speak, listApps } from "@/lib/launcher";
import { isMoving, isNight, navigationUrl, parseVoiceCommand, reminderDue, speedAlert, type DestinationName } from "@/lib/cockpit";
import { useRouteWeather } from "@/lib/route-weather";
import type { Settings } from "@/lib/settings";

export function useCockpit(settings: Settings, gps: { speed: number; coords: { lat: number; lon: number } | null }, now: Date | null, notify: (message: string) => void, configureDestination: () => void) {
  const [destination, setDestination] = useState<DestinationName>("Casa");
  const transcriptTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [listening, setListening] = useState(false);
  const [voicePhase, setVoicePhase] = useState<"off" | "waiting" | "listening" | "processing" | "error">("off");
  const lastBeep = useRef(0);
  const cleanupVoice = useRef<(() => void) | null>(null);
  const voiceStarting = useRef(false);
  const [transcript, setTranscript] = useState("");
  const current = useRef({ settings, notify, configureDestination });
  current.current = { settings, notify, configureDestination };
  const runDestination = async (name: DestinationName, appOverride?: string) => {
    const app = appOverride ?? current.current.settings.dock.nav;
    const url = navigationUrl(current.current.settings.destinations[name], app);
    if (!url) { current.current.notify(`Cadastre o endereço de ${name}`); current.current.configureDestination(); return; }
    setDestination(name);
    try { await navigateTo(url, app); } catch (error) { current.current.notify(error instanceof Error ? error.message : "Não foi possível abrir o destino"); }
  };
  const destinationRunner = useRef(runDestination); destinationRunner.current = runDestination;
  const alert = speedAlert(gps.speed, settings.speedLimit);
  useEffect(() => {
    if (alert === "normal") { lastBeep.current = 0; return; }
    if (Date.now() - lastBeep.current >= 30000) { lastBeep.current = Date.now(); void alertBeep(); }
  }, [alert, gps.speed]);
  const startVoice = async (search?: (text: string) => void, fuel?: (text: string) => boolean) => {
    if (voiceStarting.current) return;
    cleanupVoice.current?.(); cleanupVoice.current = null;
    voiceStarting.current = true;
    setTranscript(""); setVoicePhase("listening");
    try {
      cleanupVoice.current = await listenVoice((text) => {
        setTranscript(text);
        if (transcriptTimer.current) clearTimeout(transcriptTimer.current);
        transcriptTimer.current = setTimeout(() => setTranscript(""), 4500);
        if (search) { search(text.replace(/^(?:buscar|abrir|abre)\s+(?:o\s+)?/i, "")); return; }
        if (fuel?.(text)) return;
        const command = parseVoiceCommand(text);
        if (!command) {
          void listApps().then((apps) => {
            const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
            const query = normalize(text).replace(/^(?:ok\s+)?livina[,\s]*/, "").replace(/^(?:abrir|abre|abr[a-z]*|tocar)\s+(?:o\s+)?/, "").trim();
            const matches = apps.filter(app => normalize(app.label) === query);
            if (matches.length === 1 && matches[0]) void openApp(matches[0].packageName, false).then(result=> { if (!result.ok) current.current.notify(result.reason); });
            else current.current.notify("Não reconheci o comando. Toque no microfone para tentar novamente.");
          }); return;
        }
        if (command.kind === "destination") void destinationRunner.current(command.destination);
        else if (command.kind === "contact") void dialContact(command.name).catch(e => current.current.notify(e instanceof Error ? e.message : "Contato indisponível"));
        else void openApp(current.current.settings.dock[command.app], false).then(result => { if (!result.ok) current.current.notify(result.reason); });
      }, (active, error, phase) => {
        setListening(active); setVoicePhase(error ? "error" : phase ?? "off");
        if (error) current.current.notify(error);
      }, setTranscript);
    } catch(error) { setVoicePhase("error"); current.current.notify(error instanceof Error ? error.message : "Voz indisponível"); }
    finally { voiceStarting.current = false; }
  };
  const stopVoice = () => { cleanupVoice.current?.(); cleanupVoice.current = null; setListening(false); setVoicePhase("off"); };
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") { cleanupVoice.current?.(); cleanupVoice.current = null; setListening(false); setVoicePhase("off"); } };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); cleanupVoice.current?.(); if (transcriptTimer.current) clearTimeout(transcriptTimer.current); };
  }, []);
  const forecast = useRouteWeather(gps.coords, settings.destinations[destination], destination);
  const reminders = now ? settings.reminders.filter((r) => reminderDue(r, now, settings.odometer)) : [];
  return { night: !!now && settings.autoNight && isNight(now, gps.coords), moving: isMoving(gps.speed), alert, listening, voicePhase, forecast, reminders, runDestination, startVoice, stopVoice, transcript };
}