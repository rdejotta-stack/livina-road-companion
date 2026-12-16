import { beforeEach, describe, expect, it } from "vitest";
import { fuelStats, loadFuel, parseFillUp, restDue, saveFuel, suggestedDestination, TANK_LITERS, type FillUp } from "@/lib/fuel";
beforeEach(()=>localStorage.clear());
const row = (at:number,km:number,liters:number,full=true):FillUp=>({id:String(at),at,km,liters,full,cost:200});
describe("on-device fuel log",()=>{
  it("uses the owner's 50 liter tank",()=>expect(TANK_LITERS).toBe(50));
  it("requires real measured consumption before estimating range",()=>expect(fuelStats([row(1,0,50)],100).autonomy).toBeNull());
  it("calculates full-to-full consumption and remaining range",()=>expect(fuelStats([row(1,0,50),row(2,400,40)],500)).toEqual({consumption:10,autonomy:400}));
  it("includes partial fills in full-to-full consumption",()=>expect(fuelStats([row(1,0,50),row(2,200,10,false),row(3,400,30)],400).consumption).toBe(10));
  it("clamps empty tank estimate to zero",()=>expect(fuelStats([row(1,0,50),row(2,400,40)],1000).autonomy).toBe(0));
  it("persists history without changing legacy preferences",()=>{localStorage.setItem("livina-painel:settings",'{"family":"Santos"}');saveFuel(row(1,100,40));expect(loadFuel()[0]?.liters).toBe(40);expect(localStorage.getItem("livina-painel:settings")).toBe('{"family":"Santos"}');});
  it("rejects invalid capacity",()=>expect(()=>saveFuel(row(1,100,51))).toThrow());
  it("recognizes spoken liters and price",()=>expect(parseFillUp("Livina, abasteci 30 litros por 180 reais")).toEqual({liters:30,cost:180}));
});
describe("road suggestions",()=>{
  it("suggests work in the morning",()=>expect(suggestedDestination(new Date(2026,11,16,8))).toBe("Trabalho"));
  it("suggests home at night",()=>expect(suggestedDestination(new Date(2026,11,16,20))).toBe("Casa"));
  it("reminds rest only after two hours",()=>{expect(restDue(7199999,0)).toBe(false);expect(restDue(7200000,0)).toBe(true);expect(restDue(7200000,7200000)).toBe(false);});
});
