import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGps } from "@/lib/trip";
import type { Position } from "@capacitor/geolocation";
const geo=vi.hoisted(()=>({permission:vi.fn(),watch:vi.fn(),clear:vi.fn(),fix:(_pos:Position|null,_error?:unknown)=>{}}));
vi.mock("@capacitor/geolocation",()=>({Geolocation:{requestPermissions:geo.permission,watchPosition:geo.watch,clearWatch:geo.clear}}));
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();geo.permission.mockResolvedValue({location:"granted"});geo.watch.mockImplementation(async(_options,onFix)=>{geo.fix=onFix;return "gps-1";});geo.clear.mockResolvedValue(undefined);});
const fix=(latitude:number,timestamp:number):Position=>({timestamp,coords:{latitude,longitude:-46.63,accuracy:5,altitude:null,altitudeAccuracy:null,speed:10,heading:null}});
describe("GPS complete permission and readback flow",()=>{
  it("requests permission, watches, displays speed, saves kilometers and cleans up",async()=>{const {result,unmount}=renderHook(()=>useGps());await waitFor(()=>expect(geo.watch).toHaveBeenCalled());act(()=>geo.fix(fix(-23.55,1000)));act(()=>geo.fix(fix(-23.5499,2000)));expect(result.current.state).toBe("ok");expect(result.current.speed).toBe(36);expect(result.current.trip.distanceKm).toBeGreaterThan(.01);expect(result.current.totalKm).toBeGreaterThan(.01);expect(JSON.parse(localStorage.getItem("livina-painel:trip")??"{}").distanceKm).toBeGreaterThan(.01);unmount();await waitFor(()=>expect(geo.clear).toHaveBeenCalledWith({id:"gps-1"}));});
  it("recovers when location is granted in settings and the launcher resumes",async()=>{
    geo.permission.mockResolvedValueOnce({location:"denied"}).mockResolvedValue({location:"granted"});
    const {result}=renderHook(()=>useGps());
    await waitFor(()=>expect(result.current.state).toBe("denied"));
    act(()=>window.dispatchEvent(new Event("livinaForeground")));
    await waitFor(()=>expect(geo.watch).toHaveBeenCalled());
    act(()=>geo.fix(fix(-23.55,Date.now())));
    expect(result.current.state).toBe("ok");
  });
  it("reports denied permission without starting a GPS watch",async()=>{geo.permission.mockResolvedValue({location:"denied"});const {result}=renderHook(()=>useGps());await waitFor(()=>expect(result.current.state).toBe("denied"));expect(geo.watch).not.toHaveBeenCalled();});
});
