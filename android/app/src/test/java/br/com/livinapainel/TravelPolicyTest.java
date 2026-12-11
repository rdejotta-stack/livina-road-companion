package br.com.livinapainel;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class TravelPolicyTest {
    @Test public void oldAndroidDoesNotSupportSplit() {
        assertEquals("unsupported", TravelPolicy.launchStatus(23, true, false));
    }
    @Test public void manufacturerDisabledSplitIsNotRequested() {
        assertEquals("unsupported", TravelPolicy.launchStatus(35, false, false));
    }
    @Test public void beforeAndroid12LFullScreenNeedsManualSplit() {
        assertEquals("manual", TravelPolicy.launchStatus(31, true, false));
    }
    @Test public void android12LCanRequestButNotGuaranteeSplit() {
        assertEquals("requested", TravelPolicy.launchStatus(32, true, false));
    }
    @Test public void olderAndroidCanLaunchAdjacentWhenAlreadySplit() {
        assertEquals("requested", TravelPolicy.launchStatus(24, true, true));
    }
}