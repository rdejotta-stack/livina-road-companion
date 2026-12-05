package br.com.livinapainel;

import android.content.Intent;
import android.os.Bundle;
import android.view.WindowManager;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Local plugins must be registered before super.onCreate.
        registerPlugin(LauncherPlugin.class);
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        try {
            WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            c.hide(WindowInsetsCompat.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } catch (Exception ignored) {
        }
    }

    /** Pressing Home while the panel is open: go back to the main panel view. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        backToPanel();
    }

    /** As the home screen, Back never closes the panel; it closes any open screen instead. */
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        backToPanel();
    }

    private void backToPanel() {
        if (getBridge() != null) getBridge().triggerWindowJSEvent("livinaBack");
    }
}
