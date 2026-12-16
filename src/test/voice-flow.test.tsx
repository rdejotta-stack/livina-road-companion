import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCockpit } from "@/components/painel/useCockpit";
import { DEFAULT_SETTINGS } from "@/lib/settings";
const bridge=vi.hoisted(()=>({text: (_text:string)=>{}, status: (_active:boolean,_error:string,_phase?:"off"|"listening")=>{},start:vi.fn(),stop:vi.fn(),app:vi.fn(),navigate:vi.fn(),dial:vi.fn()}));
vi.mock("@/lib/launcher",()=>({DIALER:"@dialer",listenVoice:vi.fn(async(onText,onStatus)=>{bridge.start();bridge.text=onText;bridge.status=onStatus;onStatus(true,"","listening");return bridge.stop;}),openApp:bridge.app,navigateTo:bridge.navigate,dialContact:bridge.dial,alertBeep:vi.fn(),speak:vi.fn(),listApps:vi.fn(async()=>[])}));
beforeEach(()=>{vi.clearAllMocks();bridge.app.mockResolvedValue({ok:true});bridge.dial.mockResolvedValue(undefined);bridge.navigate.mockResolvedValue(undefined);});
describe("on-demand voice flow",()=>{
  const setup=()=>renderHook(()=>useCockpit({...DEFAULT_SETTINGS,destinations:{...DEFAULT_SETTINGS.destinations,Casa:{address:"Rua Santos, 10",lat:"",lon:""}}},{speed:0,coords:null},null,vi.fn(),vi.fn()));
  it("never starts the microphone on mount, even with old voice preferences",()=>{const {unmount}=renderHook(()=>useCockpit({...DEFAULT_SETTINGS,voiceEnabled:true},{speed:0,coords:null},null,vi.fn(),vi.fn()));expect(bridge.start).not.toHaveBeenCalled();unmount();});
  it("starts on tap, opens Spotify and allows explicit stop",async()=>{const {result,unmount}=setup();await act(()=>result.current.startVoice());expect(bridge.start).toHaveBeenCalledTimes(1);act(()=>bridge.text("abrir o Spotify"));await waitFor(()=>expect(bridge.app).toHaveBeenCalledWith("com.spotify.music",false));act(()=>result.current.stopVoice());expect(bridge.stop).toHaveBeenCalled();unmount();});
  it("opens the home route with a spoken request",async()=>{const {result}=setup();await act(()=>result.current.startVoice());act(()=>bridge.text("ir para casa"));expect(bridge.navigate).toHaveBeenCalledWith("https://waze.com/ul?q=Rua%20Santos%2C%2010&navigate=yes","com.waze");});
  it("opens the unique-contact dialer for Jenni",async()=>{const {result}=setup();await act(()=>result.current.startVoice());act(()=>bridge.text("ligar para Jenni"));expect(bridge.dial).toHaveBeenCalledWith("Jenni");});
  it("passes voice search to the app filter instead of opening an app",async()=>{const search=vi.fn();const {result}=setup();await act(()=>result.current.startVoice(search));act(()=>bridge.text("buscar Spotify"));expect(search).toHaveBeenCalledWith("Spotify");expect(bridge.app).not.toHaveBeenCalled();});
});
