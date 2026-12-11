import { useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Overlay, AppTile } from "./Overlay";
import { useApps } from "./useApps";
import { KNOWN_APPS, openHomeSettings, openMediaPermission, openTtsSettings, isNative, type InstalledApp } from "@/lib/launcher";
import { resetTrip } from "@/lib/trip";
import type { DockSlot, Settings } from "@/lib/settings";
import { PersonalSettings } from "./PersonalSettings";

type Target = { kind: "dock"; slot: DockSlot } | { kind: "radio" };
const SLOT_LABEL: Record<DockSlot, string> = { nav: "Navegação", music: "Música", video: "YouTube", phone: "Telefone" };

function Row({ label, value, action, onClick }: { label: string; value?: string; action: string; onClick: () => void }) {
  return (
    <div className="flex items-center gap-4 border-b border-line py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[17px] font-light">{label}</div>
        {value && <div className="truncate text-[13px] text-mist">{value}</div>}
      </div>
      <button onClick={onClick} className="h-12 shrink-0 rounded-[18px] border border-line bg-surface px-5 text-[14px] active:bg-accent">
        {action}
      </button>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-6">
      <div className="mb-1 text-[12px] uppercase tracking-[0.2em] text-mist">{title}</div>
      {children}
    </div>
  );
}

export function SettingsPanel({ settings, update, onClose, notify }: { settings: Settings; update: (p: Partial<Settings>) => void; onClose: () => void; notify: (m: string) => void }) {
  const [target, setTarget] = useState<Target | null>(null);
  const [personal, setPersonal] = useState(false);
  const { apps } = useApps(true);
  const file = useRef<HTMLInputElement>(null);
  const all: InstalledApp[] = [...KNOWN_APPS.filter((k) => !apps?.some((a) => a.packageName === k.packageName)), ...(apps ?? [])];
  const nameOf = (pkg: string) => all.find((a) => a.packageName === pkg)?.label ?? pkg;

  if (personal) return <PersonalSettings settings={settings} update={update} onClose={() => setPersonal(false)} />;

  if (target) {
    const current = target.kind === "radio" ? settings.radio : settings.dock[target.slot];
    const choose = (pkg: string) => {
      if (target.kind === "radio") update({ radio: pkg });
      else update({ dock: { ...settings.dock, [target.slot]: pkg } });
      setTarget(null);
    };
    return (
      <Overlay title={target.kind === "radio" ? "App de rádio" : `Atalho ${SLOT_LABEL[target.slot]}`} onClose={() => setTarget(null)}>
        {target.kind === "radio" && (
          <p className="mb-4 text-[14px] font-light text-silver">Escolha o app de rádio que veio na sua central (geralmente se chama “Rádio” ou “FM”).</p>
        )}
        <div className="grid grid-cols-6 gap-4">
          {all.map((a) => (
            <div key={a.packageName} className="relative">
              <AppTile label={a.label} icon={a.icon} onClick={() => choose(a.packageName)} />
              {a.packageName === current && <Check className="absolute top-2 right-2 h-5 w-5 text-silver" />}
            </div>
          ))}
        </div>
        {!isNative() && <p className="mt-4 text-[13px] text-mist">Na central, todos os apps instalados aparecem aqui.</p>}
      </Overlay>
    );
  }

  const onPhoto = (f: File | undefined) => {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const w = Math.min(960, img.width);
      c.width = w;
      c.height = Math.round((img.height * w) / img.width);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      update({ carPhoto: c.toDataURL("image/jpeg", 0.82) });
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  };

  return (
    <Overlay title="Configurações" onClose={onClose}>
      <div className="grid grid-cols-2 gap-x-10">
        <div>
          <Section title="Minha Livina">
            <Row label="Perfil, destinos e preferências" action="Ajustar" onClick={() => setPersonal(true)} />
          </Section>
          <Section title="Atalhos do dock">
            {(Object.keys(SLOT_LABEL) as DockSlot[]).map((slot) => (
              <Row key={slot} label={SLOT_LABEL[slot]} value={nameOf(settings.dock[slot])} action="Trocar" onClick={() => setTarget({ kind: "dock", slot })} />
            ))}
          </Section>
          <Section title="Rádio">
            <Row label="App de rádio da central" value={settings.radio ? nameOf(settings.radio) : "Nenhum escolhido"} action="Escolher" onClick={() => setTarget({ kind: "radio" })} />
          </Section>
        </div>
        <div>
          <Section title="Carro">
            <Row label="Foto do carro" value={settings.carPhoto ? "Foto própria" : "Livina prata"} action="Trocar foto" onClick={() => file.current?.click()} />
            {settings.carPhoto && <Row label="Voltar à foto original" action="Restaurar" onClick={() => update({ carPhoto: null })} />}
            <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </Section>
          <Section title="Viagem">
            <Row label="Distância e velocidade máxima" action="Zerar" onClick={() => { resetTrip(); notify("Viagem zerada"); }} />
          </Section>
          <Section title="Central">
            <Row label="Usar como tela inicial" value="Abre o painel quando a central liga" action="Definir" onClick={() => (isNative() ? void openHomeSettings() : notify("Disponível na central"))} />
            <Row label="Música no painel" value="Permite mostrar a faixa tocando" action="Permitir" onClick={() => (isNative() ? void openMediaPermission() : notify("Disponível na central"))} />
            <Row label="Voz em português" value="Instalar ou configurar a voz da saudação" action="Configurar" onClick={() => (isNative() ? void openTtsSettings() : notify("Disponível na central"))} />
          </Section>
        </div>
      </div>
    </Overlay>
  );
}
