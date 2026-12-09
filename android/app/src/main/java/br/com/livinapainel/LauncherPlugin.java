package br.com.livinapainel;

import android.content.ComponentName;
import android.app.ActivityManager;
import android.app.ActivityOptions;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.KeyEvent;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.text.Collator;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(name = "Launcher")
public class LauncherPlugin extends Plugin {

    private String lastArtKey = null;
    private String lastArt = null;
    private TextToSpeech tts = null;
    private boolean ttsReady = false;
    private String pendingSpeech = null;

    // ---------- Voice greeting ----------

    @PluginMethod
    public void speak(PluginCall call) {
        final String text = call.getString("text", "");
        if (text == null || text.isEmpty()) { call.resolve(); return; }
        if (tts != null && ttsReady) {
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "greet");
        } else {
            pendingSpeech = text;
            if (tts == null) {
                tts = new TextToSpeech(getContext(), status -> {
                    if (status != TextToSpeech.SUCCESS) return;
                    ttsReady = true;
                    try {
                        int r = tts.setLanguage(new Locale("pt", "BR"));
                        if (r < 0) tts.setLanguage(Locale.getDefault());
                        tts.setPitch(0.9f);
                    } catch (Exception ignored) {
                    }
                    if (pendingSpeech != null) {
                        tts.speak(pendingSpeech, TextToSpeech.QUEUE_FLUSH, null, "greet");
                        pendingSpeech = null;
                    }
                });
            }
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) { tts.shutdown(); tts = null; ttsReady = false; }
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
        int size = 96;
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
