package br.com.livinapainel;

import android.content.ComponentName;
import android.app.ActivityManager;
import android.app.ActivityOptions;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.database.Cursor;
import android.provider.ContactsContract;
import android.speech.SpeechRecognizer;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.os.Bundle;
import android.media.ToneGenerator;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.media.AudioManager;
import android.media.AudioAttributes;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;
import android.view.KeyEvent;

import androidx.core.app.NotificationManagerCompat;

import org.vosk.Model;
import org.vosk.Recognizer;
import org.vosk.android.SpeechService;
import org.vosk.android.StorageService;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;
import java.text.Collator;
import java.util.ArrayList;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(name = "Launcher", permissions = {
    @Permission(alias = "microphone", strings = { android.Manifest.permission.RECORD_AUDIO }),
    @Permission(alias = "contacts", strings = { android.Manifest.permission.READ_CONTACTS })
})
public class LauncherPlugin extends Plugin {

    private String lastArtKey = null;
    private String lastArt = null;
    private TextToSpeech tts = null;
    private boolean ttsReady = false;
    private boolean ttsInitializing = false;
    private String ttsError = null;
    private final ArrayDeque<SpeechRequest> speechQueue = new ArrayDeque<>();
    private final Map<String, PluginCall> activeSpeechCalls = new HashMap<>();
    private static final class SpeechRequest {
        final String id;
        final String text;
        final float pitch;
        final PluginCall call;
        SpeechRequest(String id, String text, float pitch, PluginCall call) {
            this.id = id; this.text = text; this.pitch = pitch; this.call = call;
        }
    }
    private SpeechRecognizer recognizer = null;
    private WakeWordEngine wakeWordEngine = null;
    private boolean commandListening = false;
    private boolean voiceWanted = false;
    private boolean voiceForeground = true;
    private int voiceErrors = 0;
    private boolean voiceUsingOnDevice = false;
    private boolean voiceFallbackUsed = false;
    private final Handler voiceHandler = new Handler(Looper.getMainLooper());
    private final Runnable listenAgain = () -> listen();

    @PluginMethod
    public void openNavigation(PluginCall call) {
        String url = call.getString("url", "");
        String pkg = call.getString("packageName", "com.waze");
        if (!(url.startsWith("https://waze.com/ul?") || url.startsWith("https://www.google.com/maps/dir/?"))) { call.reject("invalid_destination"); return; }
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(pkg);
        start(call, intent, false);
    }

    @PluginMethod
    public void beep(PluginCall call) {
        try {
            final ToneGenerator tone = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 65);
            tone.startTone(ToneGenerator.TONE_PROP_BEEP, 250);
            new Handler(Looper.getMainLooper()).postDelayed(tone::release, 500);
            call.resolve();
        } catch (Exception e) { call.reject("audio_unavailable"); }
    }

    @PluginMethod
    public void dialContact(PluginCall call) {
        if (getPermissionState("contacts") != PermissionState.GRANTED) { requestPermissionForAlias("contacts", call, "contactsGranted"); return; }
        contactsGranted(call);
    }

    @PermissionCallback
    private void contactsGranted(PluginCall call) {
        if (getPermissionState("contacts") != PermissionState.GRANTED) { call.reject("contacts_denied"); return; }
        String name = call.getString("name", "").trim();
        if (name.isEmpty()) { call.reject("contact_missing"); return; }
        Set<String> numbers = new HashSet<>();
        try (Cursor cursor = getContext().getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            new String[] { ContactsContract.CommonDataKinds.Phone.NUMBER },
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?", new String[] { "%" + name + "%" }, null)) {
            if (cursor != null) while (cursor.moveToNext()) {
                String number = cursor.getString(0);
                if (number != null) numbers.add(number.replaceAll("[^+0-9]", ""));
            }
        } catch (Exception e) { call.reject("contacts_unavailable"); return; }
        if (numbers.size() != 1) { call.reject(numbers.isEmpty() ? "contact_missing" : "contact_ambiguous"); return; }
        start(call, new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", numbers.iterator().next(), null)), false);
    }

    @PluginMethod
    public void openVoiceSettings(PluginCall call) {
        try {
            Intent settingsIntent = new Intent("android.settings.VOICE_INPUT_SETTINGS");
            if (settingsIntent.resolveActivity(getContext().getPackageManager()) == null) {
                settingsIntent = new Intent(Settings.ACTION_SETTINGS);
            }
            settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(settingsIntent);
            call.resolve();
        } catch (Exception e) {
            call.reject("voice_settings_unavailable");
        }
    }

    @PluginMethod
    public void openTtsSettings(PluginCall call) {
        try {
            Intent install = new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);
            install.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (install.resolveActivity(getContext().getPackageManager()) != null) {
                getContext().startActivity(install);
            } else {
                Intent settings = new Intent("com.android.settings.TTS_SETTINGS");
                settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (settings.resolveActivity(getContext().getPackageManager()) != null) getContext().startActivity(settings);
                else getContext().startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
            call.resolve();
        } catch (Exception e) { call.reject("tts_settings_unavailable"); }
    }

    @PluginMethod
    public void startVoice(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) { requestPermissionForAlias("microphone", call, "microphoneGranted"); return; }
        microphoneGranted(call);
    }

    @PermissionCallback
    private void microphoneGranted(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) { call.reject("microphone_denied"); return; }
        getActivity().runOnUiThread(() -> {
            voiceWanted = true;
            voiceForeground = true;
            voiceErrors = 0;
            voiceFallbackUsed = false;
            startWakeWordDetection(call);
        });
    }

    private void startWakeWordDetection(PluginCall call) {
        if (!voiceWanted || !voiceForeground) {
            if (call != null) call.reject("voice_not_active");
            return;
        }
        try {
            if (recognizer != null) {
                try { recognizer.cancel(); recognizer.destroy(); } catch (Exception ignored) {}
                recognizer = null;
            }
            commandListening = false;
            if (wakeWordEngine == null) wakeWordEngine = new WakeWordEngine(getContext());
            wakeWordEngine.start(new WakeWordEngine.Listener() {
                @Override public void onReady() {
                    if (voiceWanted && voiceForeground) voiceStatus(false, "", "waiting");
                }
                @Override public void onWakeWord() {
                    if (!voiceWanted || !voiceForeground) return;
                    commandListening = false;
                    voiceStatus(false, "", "processing");
                    JSObject event = new JSObject();
                    event.put("text", "Ok Livina");
                    notifyListeners("voiceResult", event);
                }
                @Override public void onError(String message) {
                    voiceWanted = false;
                    voiceStatus(false, message);
                }
            });
            // The detector reports "Aguardando" only after Vosk has actually
            // opened the microphone and started receiving audio.
            voiceStatus(false, "", "waiting");
            if (call != null) call.resolve();
        } catch (Exception error) {
            voiceWanted = false;
            if (call != null) call.reject("wake_word_unavailable");
            voiceStatus(false, "Não foi possível preparar o reconhecimento local da palavra Ok Livina.");
        }
    }

    @PluginMethod
    public void resumeVoice(PluginCall call) {
        if (!voiceWanted || !voiceForeground) { call.reject("voice_not_active"); return; }
        if (wakeWordEngine != null) wakeWordEngine.stop();
        commandListening = true;
        voiceErrors = 0;
        voiceFallbackUsed = false;
        if (!createVoiceRecognizer(true)) {
            commandListening = false;
            startWakeWordDetection(null);
            call.reject("voice_unavailable");
            return;
        }
        listen();
        call.resolve();
    }

    /** Prefer Android's local recognizer, then fall back to the installed system voice service. */
    private boolean createVoiceRecognizer(boolean preferOnDevice) {
        try {
            if (recognizer != null) {
                recognizer.cancel();
                recognizer.destroy();
                recognizer = null;
            }
            voiceUsingOnDevice = preferOnDevice && Build.VERSION.SDK_INT >= 31
                && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
            if (voiceUsingOnDevice) {
                recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
            } else if (SpeechRecognizer.isRecognitionAvailable(getContext())) {
                recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            } else {
                return false;
            }
            recognizer.setRecognitionListener(new RecognitionListener() {
                public void onReadyForSpeech(Bundle b) { voiceStatus(true, "", "listening"); }
                public void onBeginningOfSpeech() { voiceStatus(true, "", "listening"); }
                public void onRmsChanged(float rms) {}
                public void onBufferReceived(byte[] b) {}
                public void onEndOfSpeech() { voiceStatus(false, "", "processing"); }
                public void onError(int error) {
                    voiceStatus(false, "");
                    if (!commandListening || !voiceWanted || !voiceForeground) return;
                    if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                        voiceWanted = false;
                        voiceStatus(false, "Permita o microfone para o Livina Painel nas configurações da central.");
                        return;
                    }
                    if (voiceUsingOnDevice && !voiceFallbackUsed && shouldFallbackToSystem(error)) {
                        voiceFallbackUsed = true;
                        if (createVoiceRecognizer(false)) { restartVoice(); return; }
                    }
                    if (error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || error == SpeechRecognizer.ERROR_CLIENT) {
                        boolean keepOnDevice = voiceUsingOnDevice;
                        if (createVoiceRecognizer(keepOnDevice)) { restartVoice(); return; }
                    }
                    if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                        commandListening = false;
                        voiceStatus(false, "", "waiting");
                        restartWakeWordDetection(700);
                        return;
                    }
                    if (++voiceErrors >= 2) {
                        commandListening = false;
                        voiceStatus(false, voiceErrorText(error));
                        restartWakeWordDetection(1800);
                        return;
                    }
                    restartVoice();
                }
                public void onResults(Bundle b) {
                    voiceErrors = 0;
                    commandListening = false;
                    ArrayList<String> words = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (words != null && !words.isEmpty()) {
                        JSObject event = new JSObject();
                        event.put("text", words.get(0));
                        notifyListeners("voiceResult", event);
                    }
                    voiceStatus(false, "", "waiting");
                    restartWakeWordDetection(2200);
                }
                public void onPartialResults(Bundle b) {}
                public void onEvent(int type, Bundle b) {}
            });
            return true;
        } catch (Exception e) {
            if (recognizer != null) {
                try { recognizer.destroy(); } catch (Exception ignored) {}
                recognizer = null;
            }
            return false;
        }
    }

    private static boolean shouldFallbackToSystem(int error) {
        return error == SpeechRecognizer.ERROR_NETWORK
            || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT
            || error == SpeechRecognizer.ERROR_SERVER
            || error == 12
            || error == 13;
    }

    private static String voiceErrorText(int error) {
        if (error == SpeechRecognizer.ERROR_AUDIO) return "A central não conseguiu acessar o áudio do microfone.";
        if (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) return "O serviço de voz precisa de internet ou de português offline instalado.";
        if (error == 12 || error == 13) return "O serviço de voz não tem o idioma português disponível.";
        return "Reconhecimento de voz indisponível. Confira o microfone e o serviço de voz da central.";
    }

    private void voiceStatus(boolean listening, String error) {
        voiceStatus(listening, error, listening ? "listening" : "waiting");
    }

    private void voiceStatus(boolean listening, String error, String phase) {
        JSObject event = new JSObject();
        event.put("listening", listening);
        event.put("error", error);
        event.put("phase", phase);
        notifyListeners("voiceStatus", event);
    }

    private void restartVoice() {
        restartVoice(900);
    }

    private void restartVoice(long delayMs) {
        voiceHandler.removeCallbacks(listenAgain);
        if (voiceWanted && voiceForeground) voiceHandler.postDelayed(listenAgain, delayMs);
    }

    private void restartWakeWordDetection(long delayMs) {
        voiceHandler.postDelayed(() -> {
            if (voiceWanted && voiceForeground) startWakeWordDetection(null);
        }, delayMs);
    }

    private void listen() {
        if (!voiceWanted || !voiceForeground || !commandListening) return;
        if (recognizer == null && !createVoiceRecognizer(!voiceFallbackUsed)) {
            commandListening = false;
            voiceStatus(false, "Voz indisponível nesta central.");
            restartWakeWordDetection(1500);
            return;
        }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR");
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "pt-BR");
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        // Keep each listening window open longer so the speech service does not
        // emit its activation sound over and over during normal silence.
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 8000L);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 10000L);
        intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, voiceUsingOnDevice);
        try {
            voiceStatus(false, "", "waiting");
            recognizer.startListening(intent);
        } catch (Exception e) {
            if (voiceUsingOnDevice && !voiceFallbackUsed) {
                voiceFallbackUsed = true;
                if (createVoiceRecognizer(false)) { restartVoice(); return; }
            }
            voiceWanted = false;
            voiceStatus(false, "Voz indisponível nesta central. Confira o serviço de reconhecimento.");
        }
    }

    @PluginMethod
    public void stopVoice(PluginCall call) {
        voiceWanted = false;
        commandListening = false;
        voiceHandler.removeCallbacksAndMessages(null);
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) { try { recognizer.cancel(); recognizer.destroy(); } catch (Exception ignored) {} recognizer = null; }
            if (wakeWordEngine != null) wakeWordEngine.stop();
            voiceStatus(false, "", "off");
            call.resolve();
        });
    }
    @Override protected void handleOnPause() {
        voiceForeground = false;
        voiceHandler.removeCallbacksAndMessages(null);
        commandListening = false;
        if (recognizer != null) { try { recognizer.cancel(); } catch (Exception ignored) {} }
        if (wakeWordEngine != null) wakeWordEngine.stop();
        super.handleOnPause();
    }
    @Override protected void handleOnResume() {
        super.handleOnResume();
        voiceForeground = true;
        if (voiceWanted) restartWakeWordDetection(500);
    }

    // ---------- Voice greeting ----------

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "").trim();
        if (text.isEmpty()) { call.resolve(); return; }
        float pitch = "natural".equals(call.getString("voice", "grave")) ? 1f : 0.82f;
        speechQueue.addLast(new SpeechRequest(UUID.randomUUID().toString(), text, pitch, call));
        if (ttsReady) {
            drainSpeechQueue();
        } else if (!ttsInitializing) {
            initializeSpeechEngine();
        }
    }

    /** Initialize Brazilian Portuguese before confirming that a spoken response is available. */
    private void initializeSpeechEngine() {
        ttsInitializing = true;
        ttsError = null;
        tts = new TextToSpeech(getContext(), status -> {
            ttsInitializing = false;
            if (status != TextToSpeech.SUCCESS || tts == null) {
                ttsError = "Não foi possível iniciar a voz da central.";
                rejectQueuedSpeech(ttsError);
                return;
            }
            try {
                int language = tts.setLanguage(new Locale("pt", "BR"));
                // Some head units ship Portuguese (Portugal) or generic Portuguese
                // instead of the exact pt-BR voice. Try those before failing silently.
                if (language < TextToSpeech.LANG_AVAILABLE) {
                    language = tts.setLanguage(new Locale("pt", "PT"));
                }
                if (language < TextToSpeech.LANG_AVAILABLE) {
                    language = tts.setLanguage(new Locale("pt"));
                }
                if (language < TextToSpeech.LANG_AVAILABLE) {
                    ttsError = "A central não tem uma voz em português instalada. Abra Configurações > Voz em português para instalar os dados de fala.";
                    tts.shutdown();
                    tts = null;
                    rejectQueuedSpeech(ttsError);
                    return;
                }
                // Route speech as navigation guidance so it uses the head unit's
                // guidance/voice channel instead of competing with music media.
                tts.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
                tts.setSpeechRate(0.94f);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String utteranceId) {}
                    @Override public void onDone(String utteranceId) {
                        PluginCall pending = activeSpeechCalls.remove(utteranceId);
                        if (pending != null) pending.resolve();
                    }
                    @Override public void onError(String utteranceId) {
                        PluginCall pending = activeSpeechCalls.remove(utteranceId);
                        if (pending != null) pending.reject("speech_output_failed");
                    }
                });
                ttsReady = true;
                drainSpeechQueue();
            } catch (Exception error) {
                ttsError = "Não foi possível preparar a voz em português.";
                rejectQueuedSpeech(ttsError);
            }
        });
    }

    private void drainSpeechQueue() {
        if (!ttsReady || tts == null) return;
        while (!speechQueue.isEmpty()) {
            SpeechRequest request = speechQueue.removeFirst();
            try {
                tts.setPitch(request.pitch);
                activeSpeechCalls.put(request.id, request.call);
                int result = tts.speak(request.text, TextToSpeech.QUEUE_ADD, null, request.id);
                if (result == TextToSpeech.ERROR) {
                    activeSpeechCalls.remove(request.id);
                    request.call.reject("speech_output_failed");
                }
            } catch (Exception error) {
                activeSpeechCalls.remove(request.id);
                request.call.reject("speech_output_failed");
            }
        }
    }

    private void rejectQueuedSpeech(String reason) {
        while (!speechQueue.isEmpty()) speechQueue.removeFirst().call.reject(reason);
    }

    @Override
    protected void handleOnDestroy() {
        voiceWanted = false; commandListening = false; voiceHandler.removeCallbacksAndMessages(null);
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        if (wakeWordEngine != null) { wakeWordEngine.release(); wakeWordEngine = null; }
        rejectQueuedSpeech("speech_engine_closed");
        for (PluginCall pending : activeSpeechCalls.values()) pending.reject("speech_engine_closed");
        activeSpeechCalls.clear();
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; ttsReady = false; }
        super.handleOnDestroy();
    }

    // ---------- Opening apps ----------

    @PluginMethod
    public void launchApp(PluginCall call) {
        String pkg = call.getString("packageName");
        Boolean adjacent = call.getBoolean("adjacent", false);
        if (pkg == null || pkg.isEmpty()) {
            call.reject("missing_package");
            return;
        }
        Intent intent = findLaunchIntent(pkg);
        if (intent == null) {
            call.reject("not_installed");
            return;
        }
        start(call, intent, adjacent != null && adjacent);
    }

    /** Head units often hide launch intents; fall back to scanning launcher and leanback activities. */
    private Intent findLaunchIntent(String pkg) {
        PackageManager pm = getContext().getPackageManager();
        Intent i = pm.getLaunchIntentForPackage(pkg);
        if (i == null && Build.VERSION.SDK_INT >= 21) i = pm.getLeanbackLaunchIntentForPackage(pkg);
        if (i != null) return i;
        Intent main = new Intent(Intent.ACTION_MAIN);
        main.addCategory(Intent.CATEGORY_LAUNCHER);
        main.setPackage(pkg);
        List<ResolveInfo> list = pm.queryIntentActivities(main, 0);
        if (list == null || list.isEmpty()) return null;
        ResolveInfo ri = list.get(0);
        Intent out = new Intent(Intent.ACTION_MAIN);
        out.addCategory(Intent.CATEGORY_LAUNCHER);
        out.setComponent(new ComponentName(ri.activityInfo.packageName, ri.activityInfo.name));
        out.addFlags(Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        return out;
    }

    private boolean supportsTravelWindows() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false;
        if (getActivity().isInMultiWindowMode()) return true;
        int resource = getContext().getResources().getIdentifier("config_supportsMultiWindow", "bool", "android");
        if (resource != 0) return getContext().getResources().getBoolean(resource);
        ActivityManager manager = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        return manager != null && !manager.isLowRamDevice();
    }

    @PluginMethod
    public void getTravelCapabilities(PluginCall call) {
        boolean supported = supportsTravelWindows();
        boolean split = Build.VERSION.SDK_INT >= 24 && getActivity().isInMultiWindowMode();
        JSObject result = new JSObject();
        result.put("native", true);
        result.put("sdk", Build.VERSION.SDK_INT);
        result.put("multiWindow", supported);
        result.put("automatic", "requested".equals(TravelPolicy.launchStatus(Build.VERSION.SDK_INT, supported, split)));
        call.resolve(result);
    }

    @PluginMethod
    public void launchTravelPair(final PluginCall call) {
        launchTravelPairInternal(call, call.getString("left"), call.getString("right"));
    }

    /** Kept for older clients; no longer reports an unverified successful split. */
    @PluginMethod
    public void launchPair(final PluginCall call) {
        launchTravelPairInternal(call, call.getString("primary"), call.getString("secondary"));
    }

    private void launchTravelPairInternal(final PluginCall call, String left, String right) {
        if (left == null || right == null || left.isEmpty() || right.isEmpty()) { call.reject("not_installed"); return; }
        if (left.equals(right)) { call.reject("same_app"); return; }
        final Intent first = findLaunchIntent(left);
        final Intent second = findLaunchIntent(right);
        if (first == null || second == null) { call.reject("not_installed"); return; }
        boolean split = Build.VERSION.SDK_INT >= 24 && getActivity().isInMultiWindowMode();
        final String status = TravelPolicy.launchStatus(Build.VERSION.SDK_INT, supportsTravelWindows(), split);
        if (!"requested".equals(status)) {
            JSObject result = new JSObject(); result.put("status", status); result.put("adjacent", false); call.resolve(result);
            return;
        }
        // Launch bounds are advisory only, not an embedding API or a forced split.
        Rect display = new Rect(0, 0, getContext().getResources().getDisplayMetrics().widthPixels,
                getContext().getResources().getDisplayMetrics().heightPixels);
        final Rect rightBounds = new Rect(display.width() / 2, 0, display.width(), display.height());
        try {
            first.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ActivityOptions options = ActivityOptions.makeBasic();
            options.setLaunchBounds(new Rect(0, 0, display.width() / 2, display.height()));
            getActivity().startActivity(first, options.toBundle());
        } catch (Exception e) {
            call.reject("launch_failed"); return;
        }
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            if (getActivity().isFinishing() || getActivity().isDestroyed()) { call.reject("launch_failed"); return; }
            second.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT);
            try {
                ActivityOptions options = ActivityOptions.makeBasic();
                options.setLaunchBounds(rightBounds);
                getActivity().startActivity(second, options.toBundle());
                JSObject result = new JSObject();
                result.put("status", "requested");
                result.put("adjacent", false); // Never claim that sending a flag proves split-screen.
                call.resolve(result);
            } catch (Exception e) { call.reject("launch_failed"); }
        }, 900);
    }

    @PluginMethod
    public void openDialer(PluginCall call) {
        Boolean adjacent = call.getBoolean("adjacent", false);
        start(call, new Intent(Intent.ACTION_DIAL), adjacent != null && adjacent);
    }

    private void start(final PluginCall call, Intent intent, boolean adjacent) {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        final boolean tryAdjacent = adjacent && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N;
        if (tryAdjacent) intent.addFlags(Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT);
        try {
            getActivity().startActivity(intent);
        } catch (Exception e) {
            if (tryAdjacent) {
                // Some head units refuse split launches: retry full screen.
                try {
                    intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getActivity().startActivity(intent);
                    JSObject r = new JSObject();
                    r.put("adjacent", false);
                    call.resolve(r);
                    return;
                } catch (Exception ignored) {
                }
            }
            call.reject("launch_failed");
            return;
        }
        if (!tryAdjacent) {
            JSObject r = new JSObject();
            r.put("adjacent", false);
            call.resolve(r);
            return;
        }
        // Give the system a moment, then report whether the screen really split.
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            JSObject r = new JSObject();
            boolean split = false;
            try {
                split = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && getActivity().isInMultiWindowMode();
            } catch (Exception ignored) {
            }
            r.put("adjacent", split);
            call.resolve(r);
        }, 1200);
    }

    @PluginMethod
    public void isInstalled(PluginCall call) {
        String pkg = call.getString("packageName", "");
        JSObject r = new JSObject();
        r.put("installed", findLaunchIntent(pkg) != null);
        call.resolve(r);
    }

    // ---------- Installed apps ----------

    @PluginMethod
    public void listApps(final PluginCall call) {
        new Thread(() -> {
            try {
                PackageManager pm = getContext().getPackageManager();
                Intent main = new Intent(Intent.ACTION_MAIN);
                main.addCategory(Intent.CATEGORY_LAUNCHER);
                List<ResolveInfo> infos = pm.queryIntentActivities(main, 0);
                Set<String> seen = new HashSet<>();
                final List<JSObject> items = new ArrayList<>();
                String self = getContext().getPackageName();
                for (ResolveInfo ri : infos) {
                    String pkg = ri.activityInfo.packageName;
                    if (pkg.equals(self) || !seen.add(pkg)) continue;
                    JSObject o = new JSObject();
                    o.put("packageName", pkg);
                    o.put("label", ri.loadLabel(pm).toString());
                    try {
                        o.put("icon", drawableToDataUrl(ri.loadIcon(pm)));
                    } catch (Exception ignored) {
                    }
                    items.add(o);
                }
                final Collator collator = Collator.getInstance(new Locale("pt", "BR"));
                java.util.Collections.sort(items, (a, b) -> collator.compare(a.getString("label", ""), b.getString("label", "")));
                JSArray arr = new JSArray();
                for (JSObject o : items) arr.put(o);
                JSObject r = new JSObject();
                r.put("apps", arr);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("list_failed");
            }
        }).start();
    }

    private static String drawableToDataUrl(Drawable d) {
        int size = 48;
        Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bmp);
        d.setBounds(0, 0, size, size);
        d.draw(canvas);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bmp.compress(Bitmap.CompressFormat.PNG, 100, out);
        return "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    // ---------- Now playing ----------

    private boolean hasMediaAccess() {
        return NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(getContext().getPackageName());
    }

    private MediaController currentController() {
        MediaSessionManager m = (MediaSessionManager) getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
        if (m == null) return null;
        List<MediaController> list = m.getActiveSessions(new ComponentName(getContext(), MediaListenerService.class));
        if (list == null || list.isEmpty()) return null;
        for (MediaController c : list) {
            PlaybackState s = c.getPlaybackState();
            if (s != null && s.getState() == PlaybackState.STATE_PLAYING) return c;
        }
        return list.get(0);
    }

    @PluginMethod
    public void getNowPlaying(PluginCall call) {
        JSObject r = new JSObject();
        r.put("active", false);
        if (!hasMediaAccess()) {
            r.put("permission", false);
            call.resolve(r);
            return;
        }
        r.put("permission", true);
        try {
            MediaController c = currentController();
            if (c != null) {
                MediaMetadata md = c.getMetadata();
                PlaybackState st = c.getPlaybackState();
                r.put("active", md != null);
                r.put("packageName", c.getPackageName());
                r.put("playing", st != null && st.getState() == PlaybackState.STATE_PLAYING);
                if (md != null) {
                    String title = md.getString(MediaMetadata.METADATA_KEY_TITLE);
                    String artist = md.getString(MediaMetadata.METADATA_KEY_ARTIST);
                    if (artist == null) artist = md.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST);
                    if (title != null) r.put("title", title);
                    if (artist != null) r.put("artist", artist);
                    String key = c.getPackageName() + "|" + title;
                    if (!key.equals(lastArtKey)) {
                        lastArtKey = key;
                        lastArt = null;
                        Bitmap art = md.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
                        if (art == null) art = md.getBitmap(MediaMetadata.METADATA_KEY_ART);
                        if (art != null) {
                            Bitmap small = Bitmap.createScaledBitmap(art, 160, 160, true);
                            ByteArrayOutputStream out = new ByteArrayOutputStream();
                            small.compress(Bitmap.CompressFormat.JPEG, 85, out);
                            lastArt = "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                        }
                    }
                    if (lastArt != null) r.put("art", lastArt);
                }
            }
        } catch (SecurityException e) {
            r.put("permission", false);
        } catch (Exception ignored) {
        }
        call.resolve(r);
    }

    @PluginMethod
    public void mediaControl(PluginCall call) {
        String action = call.getString("action", "toggle");
        try {
            MediaController c = hasMediaAccess() ? currentController() : null;
            if (c != null) {
                MediaController.TransportControls t = c.getTransportControls();
                PlaybackState st = c.getPlaybackState();
                boolean playing = st != null && st.getState() == PlaybackState.STATE_PLAYING;
                if ("play".equals(action)) t.play();
                else if ("next".equals(action)) t.skipToNext();
                else if ("previous".equals(action)) t.skipToPrevious();
                else if (playing) t.pause();
                else t.play();
            } else {
                int code = "play".equals(action) ? KeyEvent.KEYCODE_MEDIA_PLAY : "next".equals(action) ? KeyEvent.KEYCODE_MEDIA_NEXT
                        : "previous".equals(action) ? KeyEvent.KEYCODE_MEDIA_PREVIOUS
                        : KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE;
                AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, code));
                    am.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, code));
                }
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("media_failed");
        }
    }

    // ---------- System screens ----------

    @PluginMethod
    public void openMediaPermission(PluginCall call) {
        openSettings(call, "android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS");
    }

    @PluginMethod
    public void openHomeSettings(PluginCall call) {
        openSettings(call, Settings.ACTION_HOME_SETTINGS);
    }

    private void openSettings(PluginCall call, String action) {
        try {
            getActivity().startActivity(new Intent(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) {
            try {
                getActivity().startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception ignored) {
            }
        }
        call.resolve();
    }
}
