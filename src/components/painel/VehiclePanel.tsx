import { useEffect, useState } from "react";
import { Check, Fuel, Phone, Plus, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Overlay } from "./Overlay";
import { loadFuel, saveFuel, fuelStats, TANK_LITERS } from "@/lib/fuel";
import { dialContact } from "@/lib/launcher";

type Favorite = { name: string; photo: string };
function loadFavorites(): Favorite[] { try { return JSON.parse(localStorage.getItem("livina:contacts:v1") ?? "[]") as Favorite[]; } catch { return []; } }
export function VehiclePanel({ mode, km, onClose, notify, draft }: { mode: "fuel" | "phone"; km: number; onClose: () => void; notify: (text: string) => void; draft: { liters: number; cost: number } | null }) {
  const [rows, setRows] = useState(loadFuel);
  const [liters, setLiters] = useState(draft?.liters.toString() ?? "");
  const [cost, setCost] = useState(draft?.cost.toString() ?? "");
  const [full, setFull] = useState(false);
  const [favorites, setFavorites] = useState(loadFavorites);
  const [name, setName] = useState("");
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (draft) { setLiters(String(draft.liters)); setCost(String(draft.cost)); } }, [draft]);
  const input = "h-12 w-full rounded-lg border border-line bg-popover px-3 text-xl";
  const stats = fuelStats(rows, km);
  const save = () => { try { saveFuel({ id: String(Date.now()), at: Date.now(), liters: Number(liters.replace(",", ".")), cost: Number(cost.replace(",", ".")), km, full }); setRows(loadFuel()); setLiters(""); setCost(""); setError(""); notify("Abastecimento salvo"); } catch(e) { setError(e instanceof Error ? e.message : "Não foi possível salvar"); } };
  return <Overlay title={mode === "fuel" ? "Abastecimento" : "Telefone · favoritos"} onClose={onClose}>
    {mode === "fuel" ? <>
      <div className="mb-5 flex gap-8 text-xl"><span>Tanque <b>{TANK_LITERS} L</b></span><span>Consumo <b>{stats.consumption?.toFixed(1) ?? "—"} km/L</b></span><span>Autonomia estimada <b>{stats.autonomy ?? "—"} km</b></span></div>
      <div className="grid grid-cols-3 gap-5"><label>Litros<input aria-label="Litros abastecidos" inputMode="decimal" className={input} value={liters} onChange={e => setLiters(e.target.value)} /></label><label>Valor total (R$)<input aria-label="Valor do abastecimento" inputMode="decimal" className={input} value={cost} onChange={e => setCost(e.target.value)} /></label><div className="flex flex-col justify-end gap-3"><label className="flex gap-3 text-lg"><input type="checkbox" checked={full} onChange={e => setFull(e.target.checked)} />Tanque ficou cheio</label><Button className="h-12" onClick={save}><Check />Salvar abastecimento</Button></div></div>
      {error && <p role="alert" className="mt-3 text-warning">{error}</p>}
      <p className="my-4 text-mist">Estimativa por GPS e abastecimentos de tanque cheio; não mede o combustível real. Dois tanques completos permitem calcular o consumo.</p>
      <table className="w-full text-left text-lg"><thead className="text-mist"><tr><th>Data</th><th>Litros</th><th>Valor</th><th>Distância GPS</th><th>Tanque</th></tr></thead><tbody>{rows.map(row => <tr key={row.id} className="border-t border-line"><td className="py-3">{new Date(row.at).toLocaleDateString("pt-BR")}</td><td>{row.liters} L</td><td>{row.cost.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td><td>{row.km.toFixed(1)} km</td><td>{row.full ? "Cheio" : "Parcial"}</td></tr>)}</tbody></table>
    </> : <>
      <div className="mb-5 grid grid-cols-3 gap-4">{favorites.map(contact => <Button key={contact.name} variant="outline" className="h-36 flex-col text-xl" onClick={() => void dialContact(contact.name).catch(e => notify(e instanceof Error ? e.message : "Contato indisponível"))}>{contact.photo ? <img src={contact.photo} alt="" className="h-20 w-20 rounded-full object-cover" /> : <UserRound className="size-16" />}<span>{contact.name}</span><Phone /></Button>)}</div>
      <div className="flex items-end gap-4"><label className="flex-1">Nome completo do contato<input aria-label="Nome do contato favorito" className={input} value={name} onChange={e => setName(e.target.value)} /></label><label className="max-w-64">Foto<input aria-label="Foto do contato" type="file" accept="image/*" onChange={e => { const file=e.target.files?.[0]; if (!file) return; const image=new Image(); const url=URL.createObjectURL(file); image.onload=()=>{ const canvas=document.createElement("canvas"); canvas.width=160; canvas.height=160; canvas.getContext("2d")?.drawImage(image,0,0,160,160); setPhoto(canvas.toDataURL("image/jpeg",.75)); URL.revokeObjectURL(url); }; image.src=url; }} /></label><Button className="h-12" disabled={!name.trim()} onClick={() => { const next=[...favorites.filter(row=>row.name!==name.trim()),{name:name.trim(),photo}]; try { localStorage.setItem("livina:contacts:v1",JSON.stringify(next)); setFavorites(next); setName(""); setPhoto(""); } catch { notify("Sem espaço para salvar o contato"); } }}><Plus />Favorito</Button></div>
      <p className="mt-5 text-mist">O contato precisa existir na agenda sincronizada da central. Por segurança, o Android abre o discador para confirmar a chamada.</p>
    </>}
  </Overlay>;
}
