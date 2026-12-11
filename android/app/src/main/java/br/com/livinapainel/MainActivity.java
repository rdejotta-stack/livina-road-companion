package br.com.livinapainel;

import android.content.Intent;
import android.app.role.RoleManager;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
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

    /** Android requires the owner's consent: an APK cannot set itself as Home. */
    @Override
    public void onResume() {
        super.onResume();
        // Notify the web panel whenever Android brings the existing launcher back to foreground.
        if (getBridge() != null) getBridge().triggerWindowJSEvent("livinaForeground");
        android.content.SharedPreferences prefs = getSharedPreferences("launcher_setup", MODE_PRIVATE);
        if (prefs.getBoolean("home_prompt_shown", false)) return;
        prefs.edit().putBoolean("home_prompt_shown", true).apply();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                RoleManager roles = (RoleManager) getSystemService(Context.ROLE_SERVICE);
                if (roles != null && roles.isRoleAvailable(RoleManager.ROLE_HOME)) {
                    if (!roles.isRoleHeld(RoleManager.ROLE_HOME)) {
                        startActivityForResult(roles.createRequestRoleIntent(RoleManager.ROLE_HOME), 101);
                    }
                    return;
                }
            }
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            android.content.pm.ResolveInfo current = getPackageManager().resolveActivity(home, 0);
            if (current != null && current.activityInfo != null
                    && getPackageName().equals(current.activityInfo.packageName)) return;
            startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
        } catch (Exception ignored) {
            // Manufacturer may block this screen; the panel's Settings keeps a manual shortcut.
        }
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
