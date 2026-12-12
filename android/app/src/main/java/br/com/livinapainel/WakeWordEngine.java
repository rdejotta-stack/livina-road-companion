package br.com.livinapainel;
import android.content.Context;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;
final class WakeWordEngine {
    interface Listener { void onWakeWord(); void onError(String message); }
    private static final String MODEL_ASSET = "vosk-model-small-pt-0.3";
    private static final String WAKE_GRAMMAR = "[\\"ok livina\\", \\"okay livina\\", \\"okey livina\\", \\"[unk]\\"]";
    private final Context context;
    private Model model;
    private SpeechService speechService;
    private Recognizer recognizer;
    private Listener listener;
    private boolean loading, requested, active, wakeReported;
    WakeWordEngine(Context context) { this.context = context.getApplicationContext(); }
    void start(Listener listener) {
        this.listener = listener; requested = true;
        if (active || loading) return;
        if (model != null) { startRecognition(); return; }
        loading = true;
        StorageService.unpack(context, MODEL_ASSET, "livina-vosk-model",
            loaded -> { loading = false; model = loaded; if (requested) startRecognition(); },
            error -> { loading = false; if (this.listener != null) this.listener.onError("Não consegui carregar o modelo de voz em português."); });
    }
    private void startRecognition() {
        if (active || model == null || !requested) return;
        try {
            try { recognizer = new Recognizer(model, 16000.0f, WAKE_GRAMMAR); }
            catch (Exception unsupportedGrammar) { recognizer = new Recognizer(model, 16000.0f); }
            speechService = new SpeechService(recognizer, 16000.0f);
            wakeReported = false;
            active = speechService.startListening(new RecognitionListener() {
                @Override public void onPartialResult(String hypothesis) { inspect(hypothesis); }
                @Override public void onResult(String hypothesis) { inspect(hypothesis); }
                @Override public void onFinalResult(String hypothesis) { inspect(hypothesis); }
                @Override public void onError(Exception error) {
                    active = false; releaseRecorder();
                    if (requested && listener != null) listener.onError("O microfone não pôde continuar ouvindo Ok Livina.");
                }
                @Override public void onTimeout() {}
            });
            if (!active) throw new IllegalStateException("wake_listener_not_started");
        } catch (Exception error) {
            active = false; releaseRecorder();
            if (listener != null) listener.onError("Não foi possível iniciar o microfone para ouvir Ok Livina.");
        }
    }
    private void inspect(String hypothesis) {
        if (!active || wakeReported || hypothesis == null) return;
        try {
            JSONObject result = new JSONObject(hypothesis);
            String recognized = result.optString("partial", result.optString("text", hypothesis));
            String text = recognized.toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9 ]", " ").trim();
            if (text.matches(".*\\blivin(a|ia)\\b.*") && text.matches(".*\\b(ok|okay|okey)\\b.*")) {
                wakeReported = true; requested = false; active = false; releaseRecorder();
                if (listener != null) listener.onWakeWord();
            }
        } catch (Exception ignored) {}
    }
    void stop() { requested = false; active = false; wakeReported = false; releaseRecorder(); }
    private void releaseRecorder() {
        if (speechService != null) {
            try { speechService.cancel(); } catch (Exception ignored) {}
            try { speechService.shutdown(); } catch (Exception ignored) {}
            speechService = null;
        }
        if (recognizer != null) { try { recognizer.close(); } catch (Exception ignored) {} recognizer = null; }
    }
    void release() { stop(); if (model != null) { try { model.close(); } catch (Exception ignored) {} model = null; } }
}
