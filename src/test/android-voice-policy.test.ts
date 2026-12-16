import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const java = readFileSync("android/app/src/main/java/br/com/livinapainel/LauncherPlugin.java","utf8");
// The command window is six seconds and renews while speech is active.
describe("native bounded microphone policy",()=>{
  it("does not call the wake word listener automatically",()=>expect(java).not.toContain("wakeWordEngine.start("));
  it("enforces a six-second silence deadline for a command",()=>expect(java).toContain("voiceHandler.postDelayed(voiceDeadline, 6000)"));
  it("stops listening before publishing the final command",()=>expect(java).toMatch(/String text = words[\s\S]*?finishVoice\(""\);[\s\S]*?notifyListeners\("voiceResult", event\)/));
  it("stops microphone when the activity leaves foreground",()=>expect(java).toContain('voiceForeground = false; finishVoice("");'));
});
