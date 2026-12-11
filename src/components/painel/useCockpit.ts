import { useEffect, useRef, useState } from "react";
import { dialContact, alertBeep, listenVoice, navigateTo, openApp, speak, resumeVoiceCommands } from "@/lib/launcher";
import { isMoving, isNight, navigationUrl, parseVoiceCommand, reminderDue, speedAlert, type DestinationName } from "@/lib/cockpit";
import { useRouteWeather } from "@/lib/route-weather";
import type { Settings } from "@/lib/settings";

export function useCockpit(settings: Settings, gps: { speed: number; coords: { lat: number; lon: number } | null }, now: Date | null, notify: (message: string) => void, configureDestination: () => void) {
  const [destination, setDestination] = useState<DestinationName>("Casa");
  const [listening, setListening] = useState(false);
  const [voicePhase, setVoicePhase] = useState<"off" | "waiting" | "listening" | "processing" | "error">("off");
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
    if (!settings.voiceEnabled) { setListening(false); setVoicePhase("off"); return; }
    let cancelled = false;
    let stop: (() => void) | undefined;
    void listenVoice((text) => {
        setVoicePhase("processing");
        const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        const wake = /(?:ok(?:ay)?|o\s+que|ei|hey|ola)?[\s,]*livin(?:a|ia)\b/i.test(normalized);
        if (!wake && Date.now() > voiceArmedUntil.current) return;
        const commandText = normalized.replace(/^\s*(?:(?:ok|okay|ei|hey|ola)\s+)?livin(?:a|ia)\b[\s,]*/i, "").trim();
        if (wake && !commandText) {
          voiceArmedUntil.current = Date.now() + 10000;
          current.current.notify("Estou ouvindo. Pode falar.");
          // TTS must never block microphone activation when the head unit lacks a Portuguese voice pack.
          void speak("Estou ouvindo. Pode falar.").catch(() => current.current.notify("A voz de resposta não está disponível; confira o mecanismo de voz da central."));
          void resumeVoiceCommands().catch(() => current.current.notify("Não consegui iniciar o microfone para ouvir o comando. Confira a permissão e o serviço de reconhecimento."));
          return;
        }
        voiceArmedUntil.current = Date.now() + 10000;
        const command = parseVoiceCommand(text);
        if (!command) {
          current.current.notify("Não reconheci o comando. Pode repetir.");
          void speak("Desculpe, não entendi o comando. Pode repetir?").catch(() => undefined);
          return;
        }
        voiceArmedUntil.current = 0;
        if (command.kind === "destination") {
          current.current.notify(`Preparando rota para ${command.destination}.`);
          void speak(`Com certeza. Preparando a rota para ${command.destination}.`).catch(() => undefined);
          void destinationRunner.current(command.destination);
        } else if (command.kind === "contact") {
          current.current.notify(`Abrindo discador para ${command.name}.`);
          void speak("Certo. Abrindo o discador.").catch(() => undefined);
          void dialContact(command.name).catch((e: unknown) => current.current.notify(e instanceof Error ? e.message : "Não foi possível abrir o contato"));
        } else {
          const appLabel = command.app === "music" ? "Spotify" : command.app === "video" ? "YouTube" : "Waze";
          void openApp(current.current.settings.dock[command.app], false).then((result) => {
            if (result.ok) {
              current.current.notify(`Abrindo ${appLabel}.`);
              void speak(`Com certeza. Abrindo ${appLabel}.`).catch(() => undefined);
            } else {
              current.current.notify(result.reason);
              void speak(`Não consegui abrir ${appLabel}.`).catch(() => undefined);
            }
          });
        }
      }, (active, error, phase) => {
        if (!cancelled) {
          setListening(active);
          setVoicePhase(error ? "error" : phase ?? (active ? "listening" : "waiting"));
          if (error) current.current.notify(error);
        }
      })
        .then((cleanup) => { if (cancelled) cleanup(); else stop = cleanup; })
        .catch((error: unknown) => { if (!cancelled) current.current.notify(error instanceof Error ? error.message : "Reconhecimento indisponível"); });
    return () => { cancelled = true; stop?.(); };
  }, [settings.voiceEnabled]);
  const forecast = useRouteWeather(gps.coords, settings.destinations[destination], destination);
  const reminders = now ? settings.reminders.filter((r) => reminderDue(r, now, settings.odometer)) : [];
  return { night: !!now && settings.autoNight && isNight(now, gps.coords), moving: isMoving(gps.speed), alert, listening, voicePhase, forecast, reminders, runDestination };
}