package br.com.livinapainel;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import android.view.accessibility.AccessibilityEvent;

/**
 * Serviço de acessibilidade usado só para um gesto: pedir ao Android que ponha o app
 * da frente em tela dividida (GLOBAL_ACTION_TOGGLE_SPLIT_SCREEN). Não lê o conteúdo
 * das telas (canRetrieveWindowContent=false) e só observa qual app abriu.
 * O usuário precisa ativá-lo uma vez em Configurações → Acessibilidade.
 */
public class SplitScreenService extends AccessibilityService {

    interface Done { void run(boolean ok); }

    private static volatile SplitScreenService instance;

    static SplitScreenService get() { return instance; }

    private final Handler handler = new Handler(Looper.getMainLooper());
    private String waitingPackage;
    private Done waitingDone;
    private boolean scheduled;
    private final Runnable fire = this::fireNow;

    @Override protected void onServiceConnected() { instance = this; }

    @Override public boolean onUnbind(Intent intent) {
        instance = null;
        cancel();
        return super.onUnbind(intent);
    }

    @Override public void onDestroy() {
        instance = null;
        cancel();
        super.onDestroy();
    }

    @Override public void onInterrupt() { }

    /** Waits until {@code pkg} is on screen (max 4 s), lets the window settle, then docks it. */
    void dockWhenVisible(String pkg, Done done) {
        cancel();
        waitingPackage = pkg;
        waitingDone = done;
        handler.postDelayed(fire, 4000); // fallback: try anyway if the event never arrives
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) {
        if (waitingPackage == null || scheduled || event == null || event.getPackageName() == null) return;
        if (waitingPackage.contentEquals(event.getPackageName())) {
            scheduled = true;
            handler.removeCallbacks(fire);
            handler.postDelayed(fire, 700); // let the opening animation finish
        }
    }

    private void fireNow() {
        Done done = waitingDone;
        boolean ok = false;
        try { ok = performGlobalAction(GLOBAL_ACTION_TOGGLE_SPLIT_SCREEN); } catch (Exception ignored) { }
        waitingPackage = null;
        waitingDone = null;
        scheduled = false;
        if (done != null) done.run(ok);
    }

    private void cancel() {
        handler.removeCallbacks(fire);
        waitingPackage = null;
        waitingDone = null;
        scheduled = false;
    }
}
