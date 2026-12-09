<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Android app is Capacitor 7 wrapping the prerendered `/` (webDir dist/client); keep `/` prerendered and all assets bundled so it works offline in the car.
- Native features live in android/.../LauncherPlugin.java ("Launcher" plugin); JS calls them only through src/lib/launcher.ts, which has browser fallbacks.
- Panel is laid out on a fixed 1024x600 stage and scaled to the screen (Stage.tsx), so the look is identical on any head unit density.
- Settings and trip data stay in device localStorage: single-device launcher, no account.
- Look is the "Cockpit holográfico" design (deep black, cyan/blue glow, Orbitron display + Rajdhani body via bundled @fontsource); fonts stay bundled for offline use.
- Car is a pre-rendered 3D-style image (src/assets/livina-xgear-3d.jpg) with CSS float/turn, not a WebGL model: no accurate free 3D model of the Livina X-Gear 2014 exists and the head unit GPU is weak.
- LauncherPlugin.findLaunchIntent falls back to scanning LAUNCHER activities and the manifest declares QUERY_ALL_PACKAGES, because head units often hide launch intents (sideloaded APK, no Play review).
- Startup voice greeting uses Android TextToSpeech via Launcher.speak (WebView has no reliable speechSynthesis).
- TravelMode is a separate full-viewport view; home shortcuts launch single apps, so the original cockpit remains unchanged.
- Real third-party apps use Launcher.launchTravelPair and Android multi-window APIs, never WebView embedding; Android owns placement and launch results report requests rather than unverified successful splits.
- TravelPolicy gates adjacent launch to Android 12L+ or existing multi-window; earlier fullscreen devices require manual system split because public APIs cannot force it.
- Travel app choices stay in separate device storage so legacy home settings are preserved.
- Center Stage absolutely and measure its viewport container with ResizeObserver, so the fixed canvas cannot expand a grid track and clip on narrow phone screens.
- GitHub Actions builds the offline Capacitor assets and signed debug APK on default-branch pushes and manual runs, publishing a direct APK release; keep CI version codes increasing so updates install in place.
- CI signing uses a private cached Android debug keystore, optionally overridden by ANDROID_DEBUG_KEYSTORE_BASE64; never commit or publish signing keys because they permit impersonating updates.
- Request the Android Home role once on first resume, with the system Home settings fallback on older devices; Android requires user consent rather than silently replacing the launcher.
