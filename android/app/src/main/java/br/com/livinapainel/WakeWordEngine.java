package br.com.livinapainel;

import android.content.Context;
import org.json.JSONObject;
import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.RecognitionListener;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;

/** Offline Portuguese wake-word detector. It listens only for the activation phrase. */
final class WakeWordEngine {
    interface Listener {
        void onReady();
        void onWakeWord();
        void onError(String message);
    }

    private static final String MODEL_ASSET = "vosk-model-small-pt-0.3";
    private static final String WAKE_GRAMMAR = "[\"ok livina\", \"okay livina\", \"okey livina\", \"[unk]\"]";

    private final Context context;
    private Model model;
    private SpeechService speechService;
    private Recognizer recognizer;
    private Listener listener;
    private boolean loading;
    private boolean requested;
    private boolean active;
    private boolean wakeReported;

    WakeWordEngine(Context context) {
        this.context = context.getApplicationContext();
    }

    void start(Listener listener) {
        this.listener = listener;
        requested = true;
        if (active) return;
        if (model != null) {
            startRecognition();
            return;
        }
        if (loading) return;
        loading = true;
        StorageService.unpack(context, MODEL_ASSET, "livina-vosk-model",
            loaded -> {
                loading = false;
                model = loaded;
                if (requested) startRecognition();
            },
            error -> {
                loading = false;
                if (this.listener != null) this.listener.onError(
                    "Não consegui carregar o modelo de voz em português. Abra o Livina Painel novamente."
                );
            }
        );
    }

    private void startRecognition() {
        if (active || model == null || !requested) return;
        try {
            try {
                recognizer = new Recognizer(model, 16000.0f, WAKE_GRAMMAR);
            } catch (Exception unsupportedGrammar) {
                // Some compact language models do not expose dynamic grammar support.
                recognizer = new Recognizer(model, 16000.0f);
            }
            speechService = new SpeechService(recognizer, 16000.0f);
            wakeReported = false;
            active = speechService.startListening(new RecognitionListener() {
                @Override public void onPartialResult(String hypothesis) { inspect(hypothesis); }
                @Override public void onResult(String hypothesis) { inspect(hypothesis); }
                @Override public void onFinalResult(String hypothesis) { inspect(hypothesis); }
                @Override public void onError(Exception error) {
                    active = false;
                    releaseRecorder();
                    if (listener != null) listener.onError("O microfone não pôde iniciar a escuta local.");
                }
                @Override public void onTimeout() {}
            });
            if (!active) throw new IllegalStateException("wake_listener_not_started");
            if (listener != null) listener.onReady();
        } catch (Exception error) {
            active = false;
            releaseRecorder();
            if (listener != null) listener.onError("Não foi possível iniciar o microfone para ouvir Ok Livina.");
        }
    }

    private void inspect(String hypothesis) {
        if (!active || wakeReported || hypothesis == null) return;
        try {
            JSONObject result = new JSONObject(hypothesis);
            // Vosk partial hypotheses use "partial"; final hypotheses use "text".
            String text = result.optString("partial", "");
            if (text.isEmpty()) text = result.optString("text", hypothesis);
            text = java.text.Normalizer.normalize(text, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(java.util.Locale.ROOT)
                .replaceAll("[^a-z0-9 ]", " ").trim();
            boolean hasLivina = text.matches(".*\\blivin(a|ia)\\b.*");
            boolean hasOk = text.matches(".*\\b(ok|okay|okey)\\b.*");
            if (hasLivina && hasOk) {
                wakeReported = true;
                requested = false;
                active = false;
                releaseRecorder();
                if (listener != null) listener.onWakeWord();
            }
        } catch (Exception ignored) {
            // Partial hypotheses may arrive before a complete JSON object is available.
        }
    }

    void stop() {
        requested = false;
        active = false;
        wakeReported = false;
        releaseRecorder();
    }

    private void releaseRecorder() {
        if (speechService != null) {
            try { speechService.cancel(); } catch (Exception ignored) {}
            try { speechService.shutdown(); } catch (Exception ignored) {}
            speechService = null;
        }
        if (recognizer != null) {
            try { recognizer.close(); } catch (Exception ignored) {}
            recognizer = null;
        }
    }

    void release() {
        stop();
        if (model != null) {
            try { model.close(); } catch (Exception ignored) {}
            model = null;
        }
    }
}
