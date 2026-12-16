import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppsDrawer, filterApps } from "@/components/painel/AppsDrawer";
import { DEFAULT_SETTINGS } from "@/lib/settings";
const list=vi.hoisted(()=>Array.from({length:50},(_,i)=>({packageName:`app.${i}`,label:i===49?"Navegação pessoal":`Aplicativo ${i}`})));
vi.mock("@/components/painel/useApps",()=>({useApps:()=>({apps:list,error:false,native:true})}));
describe("installed app selection",()=>{
  it("searches installed names ignoring Portuguese accents",()=>{expect(filterApps(list,"navegacao").map(app=>app.packageName)).toEqual(["app.49"]);});
  it("searches and launches a real selected package from a large list",()=>{const launch=vi.fn();render(<AppsDrawer settings={DEFAULT_SETTINGS} onLaunch={launch} onSettings={vi.fn()} onClose={vi.fn()} onVoiceSearch={vi.fn()}/>);fireEvent.change(screen.getByLabelText("Buscar aplicativo"),{target:{value:"Navegação pessoal"}});fireEvent.click(screen.getByRole("button",{name:"Navegação pessoal"}));expect(launch).toHaveBeenCalledWith("app.49","Navegação pessoal");});
});
