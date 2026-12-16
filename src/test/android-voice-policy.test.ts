import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const java = readFileSync("android/app/src/main/java/br/com/livinapainel/LauncherPlugin.java","utf8");
describe("native bounded microphone policy",()=>{
  it("does not call the wake word listener automatically",()=>expect(java).not.toContain("wakeWordEngine.start("));
  it("keeps at least six seconds for speech and renews the timer",()=>{
    expect(java).toContain("extendVoiceDeadline(6000L)");
    expect(java).toContain("voiceHandler.postDelayed(voiceDeadline, millis)");
    expect(java).toContain("extendVoiceDeadline(10000L)");
  });
  it("requests Brazilian Portuguese and does not force Android offline mode",()=>{
    expect(java).toContain('RecognizerIntent.EXTRA_LANGUAGE, "pt-BR"');
    expect(java).toContain("RecognizerIntent.EXTRA_PREFER_OFFLINE, false");
  });
  it("falls back to the bundled local Portuguese model",()=>expect(java).toContain('StorageService.unpack(getContext(), "vosk-model-small-pt-0.3"'));
  it("stops listening before publishing the final command",()=>{
    const block = java.slice(java.indexOf("public void onResults"), java.indexOf("public void onPartialResults"));
    expect(block.indexOf('finishVoice("");')).toBeGreaterThan(-1);
    expect(block.indexOf('finishVoice("");')).toBeLessThan(block.indexOf('notifyListeners("voiceResult", event)'));
  });
  it("stops microphone when the activity leaves foreground",()=>expect(java).toContain('voiceForeground = false; finishVoice("");'));
});
