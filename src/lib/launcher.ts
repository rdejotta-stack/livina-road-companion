import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export type InstalledApp = { packageName: string; label: string; icon?: string };
export type NowPlaying = {
  permission: boolean;
  active: boolean;
  title?: string;
  artist?: string;
  art?: string;
  playing?: boolean;
  packageName?: string;
};

interface LauncherPlugin {
  launchApp(o: { packageName: string; adjacent: boolean }): Promise<{ adjacent: boolean }>;
  openDialer(o: { adjacent: boolean }): Promise<{ adjacent: boolean }>;
  listApps(): Promise<{ apps: InstalledApp[] }>;
  isInstalled(o: { packageName: string }): Promise<{ installed: boolean }>;
  getNowPlaying(): Promise<NowPlaying>;
  mediaControl(o: { action: "toggle" | "play" | "next" | "previous" }): Promise<void>;
  openMediaPermission(): Promise<void>;
  openHomeSettings(): Promise<void>;
  launchPair(o: { primary: string; secondary: string }): Promise<{ adjacent: boolean }>;
  speak(o: { text: string; voice: string }): Promise<void>;
  openNavigation(o: { url: string; packageName: string }): Promise<{ adjacent: boolean }>;
  beep(): Promise<void>;
  dialContact(o: { name: string }): Promise<void>;
  startVoice(): Promise<void>;
  resumeVoice(): Promise<void>;
  stopVoice(): Promise<void>;
  openVoiceSettings(): Promise<void>;
  addListener(event: "voiceResult", listener: (data: { text: string }) => void): Promise<PluginListenerHandle>;
  addListener(event: "voiceStatus", listener: (data: { listening: boolean; error: string; phase?: VoicePhase }) => void): Promise<PluginListenerHandle>;
  addListener(event: "voicePartial", listener: (data: { text: string }) => void): Promise<PluginListenerHandle>;
  getTravelCapabilities(): Promise<TravelCapabilities>;
  launchTravelPair(o: { left: string; right: string }): Promise<TravelLaunch>;
}

const Launcher = registerPlugin<LauncherPlugin>("Launcher");

export type TravelCapabilities = { native: boolean; sdk: number; multiWindow: boolean; automatic: boolean };
export type TravelLaunch = { status: "requested" | "manual" | "unsupported" };

export async function getTravelCapabilities(): Promise<TravelCapabilities> {
  if (!isNative()) return { native: false, sdk: 0, multiWindow: false, automatic: false };
  return Launcher.getTravelCapabilities();
}

export async function launchTravelPair(left: string, right: string): Promise<TravelLaunch> {
  if (!isNative()) throw new Error("O uso simultâneo dos aplicativos está disponível no APK da central Android.");
  try { return await Launcher.launchTravelPair({ left, right }); }
  catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code.includes("not_installed")) throw new Error("Instale os dois aplicativos escolhidos na central.");
    if (code.includes("same_app")) throw new Error("Escolha dois aplicativos diferentes.");
    throw new Error("A central não permitiu abrir o par. Você pode abrir cada app separadamente.");
  }
}

export const isNative = () => Capacitor.isNativePlatform();

/** Special values that are not package names. */
export const DIALER = "@dialer";
export const DRAWER = "@drawer";

export const KNOWN_APPS: InstalledApp[] = [
  { packageName: "com.waze", label: "Waze" },
  { packageName: "com.google.android.apps.maps", label: "Google Maps" },
  { packageName: "com.spotify.music", label: "Spotify" },
  { packageName: "com.google.android.youtube", label: "YouTube" },
  { packageName: "com.google.android.apps.youtube.music", label: "YouTube Music" },
  { packageName: DIALER, label: "Discador do Android" },
];

const WEB_URLS: Record<string, string> = {
  "com.waze": "https://waze.com/ul",
  "com.google.android.apps.maps": "https://maps.google.com",
  "com.spotify.music": "https://open.spotify.com",
  "com.google.android.youtube": "https://m.youtube.com",
  "com.google.android.apps.youtube.music": "https://music.youtube.com",
};

export type LaunchResult = { ok: true; adjacent: boolean } | { ok: false; reason: string };

export async function openApp(packageName: string, adjacent: boolean): Promise<LaunchResult> {
  if (!isNative()) {
    const url = WEB_URLS[packageName];
    if (url) {
      window.open(url, "_blank", "noopener");
      return { ok: true, adjacent: false };
    }
    return { ok: false, reason: "Disponível quando o painel estiver instalado na central." };
  }
  try {
    const r =
      packageName === DIALER
        ? await Launcher.openDialer({ adjacent })
        : await Launcher.launchApp({ packageName, adjacent });
    return { ok: true, adjacent: r.adjacent };
  } catch {
    return { ok: false, reason: "Esse app não está instalado na central." };
  }
}

export async function listApps(): Promise<InstalledApp[]> {
  if (!isNative()) return [];
  const r = await Launcher.listApps();
  return r.apps;
}

export async function getNowPlaying(): Promise<NowPlaying | null> {
  if (!isNative()) return null;
  try {
    return await Launcher.getNowPlaying();
  } catch {
    return null;
  }
}

export const mediaControl = (action: "toggle" | "play" | "next" | "previous") =>
  isNative() ? Launcher.mediaControl({ action }).catch(() => undefined) : Promise.resolve();
export const openMediaPermission = () =>
  isNative() ? Launcher.openMediaPermission().catch(() => undefined) : Promise.resolve();
export const openHomeSettings = () =>
  isNative() ? Launcher.openHomeSettings().catch(() => undefined) : Promise.resolve();

/** Greeting spoken when the panel starts: native voice in the car, browser voice in preview. */
export function speak(text: string, voice = "grave") {
  if (isNative()) return Launcher.speak({ text, voice });
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "pt-BR";
      u.pitch = voice === "grave" ? 0.82 : 1;
      window.speechSynthesis.speak(u);
    }
  } catch {
    /* no voice available */
  }
  return Promise.resolve();
}

export async function navigateTo(url: string, packageName: string) {
  if (!isNative()) { window.open(url, "_blank", "noopener"); return; }
  try { await Launcher.openNavigation({ url, packageName }); } catch { throw new Error("Não foi possível abrir o mapa. Confira se o app escolhido está instalado."); }
}
export async function dialContact(name: string) {
  if (!isNative()) throw new Error("Contatos disponíveis no APK da central.");
  try { await Launcher.dialContact({ name }); } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    throw new Error(reason.includes("ambiguous") ? "Há mais de um número. Diga o nome completo do contato." : reason.includes("denied") ? "Permita acesso aos contatos para usar esse comando." : "Contato não encontrado na central. Sincronize os contatos do telefone.");
  }
}
export const alertBeep = () => isNative() ? Launcher.beep().catch(() => undefined) : Promise.resolve();
export const openVoiceSettings = () =>
  isNative() ? Launcher.openVoiceSettings().catch(() => undefined) : Promise.resolve();

export type VoicePhase = "off" | "waiting" | "listening" | "processing" | "error";

export async function resumeVoiceCommands() {
  if (!isNative()) return;
  await Launcher.resumeVoice();
}

type BrowserRecognition = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
  start(): void; abort(): void;
};
export async function listenVoice(onText: (text: string) => void, onStatus: (listening: boolean, error: string, phase?: VoicePhase) => void, onPartial: (text: string) => void = () => undefined) {
  if (!isNative()) {
    const browser = window as Window & { SpeechRecognition?: new () => BrowserRecognition; webkitSpeechRecognition?: new () => BrowserRecognition };
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognition) throw new Error("O reconhecimento de voz está disponível no APK da central.");
    const recognition = new Recognition();
    recognition.lang = "pt-BR"; recognition.continuous = false; recognition.interimResults = true;
    const stop = () => { clearTimeout(deadline); recognition.abort(); onStatus(false, "", "off"); };
    const deadline = setTimeout(stop, 10000);
    recognition.onresult = (event) => {
      for (let i = 0; i < event.results.length; i++) {
        const row = event.results[i]; if (!row) continue;
        onPartial(row[0].transcript);
        if (row.isFinal) { stop(); onText(row[0].transcript); return; }
      }
    };
    recognition.onerror = () => { stop(); onStatus(false, "Não foi possível ouvir. Confira a permissão do microfone.", "error"); };
    recognition.onend = () => { clearTimeout(deadline); onStatus(false, "", "off"); };
    recognition.start(); onStatus(true, "", "listening");
    return stop;
  }
  const handles: PluginListenerHandle[] = [];
  try {
    handles.push(await Launcher.addListener("voiceResult", (event) => onText(event.text)));
    handles.push(await Launcher.addListener("voicePartial", (event) => onPartial(event.text)));
    handles.push(await Launcher.addListener("voiceStatus", (event) => onStatus(event.listening, event.error, event.phase)));
    await Launcher.startVoice();
  } catch (error) {
    await Promise.all(handles.map((handle) => handle.remove()));
    const reason = error instanceof Error ? error.message : "";
    throw new Error(reason.includes("microphone_denied") ? "Permita acesso ao microfone nas configurações do Android." : "Ative o serviço de voz em português nas configurações da central.");
  }
  return () => { void Launcher.stopVoice(); handles.forEach((handle) => void handle.remove()); };
}

/** Map on one side, media on the other. */
export async function openPair(primary: string, secondary: string): Promise<LaunchResult> {
  if (!isNative()) return openApp(secondary, false);
  try {
    const r = await Launcher.launchPair({ primary, secondary });
    return { ok: true, adjacent: r.adjacent };
  } catch {
    return { ok: false, reason: "Esses apps não estão instalados na central." };
  }
}
