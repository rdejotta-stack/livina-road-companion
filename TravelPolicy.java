package br.com.livinapainel;

/** Public Android APIs can request, but cannot guarantee, another app's window placement. */
final class TravelPolicy {
    static String launchStatus(int sdk, boolean supported, boolean alreadySplit) {
        if (sdk < 24 || !supported) return "unsupported";
        if (sdk < 32 && !alreadySplit) return "manual";
        return "requested";
    }

    /**
     * What to do when the person taps "Abrir par".
     * "adjacent": already in split screen, just launch the second app beside the first.
     * "accessibility": ask the accessibility service to dock the first app, then open the second.
     * "needs_accessibility": would work, but the service is off. "unsupported": ROM has no multi-window.
     */
    static String pairPlan(int sdk, boolean supported, boolean alreadySplit, boolean serviceOn) {
        if (sdk < 24 || !supported) return "unsupported";
        if (alreadySplit) return "adjacent";
        return serviceOn ? "accessibility" : "needs_accessibility";
    }
}
