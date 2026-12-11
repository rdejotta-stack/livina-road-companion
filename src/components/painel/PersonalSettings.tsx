import { useEffect, useState, type ReactNode } from "react";
import { Home, Mic, Palette, Shield, NotebookPen, Bell, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Overlay } from "./Overlay";
import { DESTINATIONS, type Highlight } from "@/lib/cockpit";
import { averageKmh, diaryTotals, EMPTY_JOURNEY, loadActiveJourney, loadDiary, persistJourney } from "@/lib/diary";
import { openVoiceSettings, speak } from "@/lib/launcher";
import { greeting } from "@/lib/greeting";
import type { Settings } from "@/lib/settings";

const TABS = [{ id: "profile", label: "Perfil", Icon: Mic }, { id: "destinations", label: "Destinos", Icon: Home }, { id: "safety", label: "Tela e alertas", Icon: Shield }, { id: "diary", label: "Diário", Icon: NotebookPen }, { id: "reminders", label: "Lembretes", Icon: Bell }] as const;
type Tab = typeof TABS[number]["id"];
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block"><span className="mb-1 block text-[16px] font-semibold text-mist">{label}</span>{children}</label>; }
const input = "h-12 w-full rounded-lg border border-line bg-popover px-3 text-[18px] text-foreground";
export function PersonalSettings({ settings, update, onClose, initialTab = "profile" }: { settings: Settings; update: (patch: Partial<Settings>) => void; onClose: () => void; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [diary, setDiary] = useState(loadDiary);
  const [active, setActive] = useState(loadActiveJourney);
  useEffect(() => {
    const refresh = () => { setDiary(loadDiary()); setActive(loadActiveJourney()); };
    const timer = setInterval(refresh, 5000); window.addEventListener("livina-diary", refresh);
    return () => { clearInterval(timer); window.removeEventListener("livina-diary", refresh); };
  }, []);
  const rows = active.active ? [active.active, ...diary] : diary;
  const totals = diaryTotals(rows, new Date());
  return <Overlay title="Minha Livina" onClose={onClose}>
    <nav className="mb-5 flex gap-2" aria-label="Ajustes pessoais">{TABS.map(({ id, label, Icon }) => <Button key={id} variant={tab === id ? "secondary" : "outline"} className="h-12 flex-1 text-[16px]" onClick={() => setTab(id)}><Icon />{label}</Button>)}</nav>
    {tab === "profile" && <div className="grid grid-cols-2 gap-8">
      <div className="space-y-5"><Field label="Nome / família"><input className={input} maxLength={40} value={settings.family} onChange={(e) => update({ family: e.target.value })} /></Field>
        <Field label="Voz da saudação"><select className={input} value={settings.voice} onChange={(e) => update({ voice: e.target.value === "natural" ? "natural" : "grave" })}><option value="grave">Grave</option><option value="natural">Natural</option></select></Field>
        <Button variant="outline" className="h-12" onClick={() => void speak(greeting(new Date(), settings.family), settings.voice)}><Mic />Testar saudação</Button>
      </div><div className="space-y-6">
        <label className="flex items-center gap-4 text-xl"><input type="checkbox" className="h-6 w-6 accent-cyan" checked={settings.voiceEnabled} onChange={(e) => update({ voiceEnabled: e.target.checked })} />Ok Livina</label>
        <Button variant="outline" className="h-12" onClick={() => void openVoiceSettings()}><Mic />Configurar serviço e idioma de voz</Button>
        <p className="text-[17px] text-mist">O Ok Livina precisa de um serviço de reconhecimento instalado na central, como o Google, com português (Brasil) disponível. Se não houver esse serviço, instale/ative o app Google ou Serviços de fala do Google e baixe o idioma português (Brasil). O reconhecimento pode usar internet.</p>
        <label className="flex items-center gap-4 text-xl"><input type="checkbox" className="h-6 w-6 accent-cyan" checked={settings.radioOnStart} onChange={(e) => update({ radioOnStart: e.target.checked })} />Retomar áudio na partida</label>
      </div>
    </div>}
    {tab === "destinations" && <div className="grid grid-cols-3 gap-5">{DESTINATIONS.map((name) => {
      const destination = settings.destinations[name];
      const change = (key: "address" | "lat" | "lon", value: string) => update({ destinations: { ...settings.destinations, [name]: { ...destination, [key]: value } } });
      return <section key={name} className="space-y-4"><h3 className="text-2xl font-bold text-cyan">{name}</h3><Field label={`Endereço de ${name}`}><input className={input} value={destination.address} onChange={(e) => change("address", e.target.value)} /></Field>
        <Field label={`Latitude de ${name} (opcional)`}><input className={input} inputMode="decimal" value={destination.lat} onChange={(e) => change("lat", e.target.value)} /></Field>
        <Field label={`Longitude de ${name} (opcional)`}><input className={input} inputMode="decimal" value={destination.lon} onChange={(e) => change("lon", e.target.value)} /></Field>
      </section>;
    })}<p className="col-span-3 text-[16px] text-mist">Previsão do caminho: requer coordenadas e internet; estimativa regional, não acompanha a rota calculada pelo Waze/Maps.</p></div>}
    {tab === "safety" && <div className="grid grid-cols-2 gap-8"><div className="space-y-5"><Field label="Limite de velocidade (km/h; 0 desativa)"><input className={input} type="number" min="0" max="250" value={settings.speedLimit} onChange={(e) => update({ speedLimit: Math.max(0, Math.min(250, Number(e.target.value) || 0)) })} /></Field>
      <label className="flex items-center gap-4 text-xl"><input type="checkbox" className="h-6 w-6 accent-cyan" checked={settings.autoNight} onChange={(e) => update({ autoNight: e.target.checked })} />Modo noite automático</label><p className="text-[16px] text-mist">Pôr do sol pela posição GPS; sem GPS, das 18h às 6h.</p></div>
      <div><h3 className="mb-4 flex items-center gap-2 text-xl"><Palette />Cor de destaque</h3><div className="grid grid-cols-2 gap-4">{([ ["cyan", "Ciano"], ["red", "Vermelho esportivo"], ["purple", "Roxo"], ["gold", "Dourado"] ] as [Highlight, string][]).map(([color, label]) => <Button key={color} variant="outline" className="h-16 justify-start" aria-label={label} aria-pressed={settings.highlight === color} onClick={() => update({ highlight: color })}><span className={`color-swatch swatch-${color}`} />{label}{settings.highlight === color && <Check className="ml-auto" />}</Button>)}</div></div>
    </div>}
    {tab === "diary" && <div><div className="mb-4 flex items-center gap-8 text-xl"><span>Semana <b className="text-cyan">{totals.week.toFixed(1)} km</b></span><span>Mês <b className="text-cyan">{totals.month.toFixed(1)} km</b></span>{active.active && <Button variant="outline" onClick={() => { persistJourney({ ...EMPTY_JOURNEY }, active.active); window.dispatchEvent(new Event("livina-journey-end")); setActive({ ...EMPTY_JOURNEY }); setDiary(loadDiary()); }}><Check />Encerrar viagem</Button>}</div>
      {rows.length === 0 ? <p className="text-xl text-mist">Nenhuma viagem registrada.</p> : <table className="w-full text-left text-[18px]"><thead className="text-mist"><tr><th className="py-3">Partida</th><th>Distância</th><th>Tempo</th><th>Média</th><th>Máxima</th></tr></thead><tbody>{rows.map((journey) => <tr key={journey.id} className="border-t border-line"><td className="py-3">{new Date(journey.start).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}{active.active?.id === journey.id && <span className="ml-2 text-cyan">Em curso</span>}</td><td>{journey.distanceKm.toFixed(1)} km</td><td>{Math.round(journey.durationMs / 60000)} min</td><td>{averageKmh(journey).toFixed(0)} km/h</td><td>{journey.maxKmh} km/h</td></tr>)}</tbody></table>}
    </div>}
    {tab === "reminders" && <div><div className="mb-5 max-w-sm"><Field label="Odômetro atual (km)"><input className={input} type="number" min="0" value={settings.odometer} onChange={(e) => update({ odometer: Math.max(0, Number(e.target.value) || 0) })} /></Field></div><div className="grid grid-cols-3 gap-5">{settings.reminders.map((reminder) => <section key={reminder.id} className="space-y-4"><h3 className="text-2xl font-semibold">{reminder.label}</h3><Field label={`Data · ${reminder.label}`}><input type="date" className={input} value={reminder.date} onChange={(e) => update({ reminders: settings.reminders.map((r) => r.id === reminder.id ? { ...r, date: e.target.value } : r) })} /></Field>{reminder.id !== "ipva" && <Field label={`Quilometragem · ${reminder.label}`}><input type="number" min="0" className={input} value={reminder.km ?? ""} onChange={(e) => update({ reminders: settings.reminders.map((r) => r.id === reminder.id ? { ...r, km: e.target.value ? Math.max(0, Number(e.target.value)) : null } : r) })} /></Field>}<Button variant="outline" onClick={() => update({ reminders: settings.reminders.map((r) => r.id === reminder.id ? { ...r, date: "", km: null } : r) })}><Check />Marcar realizado</Button></section>)}</div><p className="mt-5 text-[16px] text-mist">Aviso até 7 dias ou 300 km antes. Odômetro informado manualmente, sem conexão com o motor.</p></div>}
  </Overlay>;
}