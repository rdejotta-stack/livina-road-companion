package br.com.livinapainel;

/** Public Android APIs can request, but cannot guarantee, another app's window placement. */
final class TravelPolicy {
    static String launchStatus(int sdk, boolean supported, boolean alreadySplit) {
        if (sdk < 24 || !supported) return "unsupported";
        if (sdk < 32 && !alreadySplit) return "manual";
        return "requested";
    }
}