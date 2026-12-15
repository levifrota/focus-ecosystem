package app.focus.policy

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class ForegroundEventsTest {
    private fun fg(pkg: String, at: Long) = UsageEvent(pkg, at, foreground = true)

    @Test
    fun picksTheMostRecentAppThatCameToTheForeground() {
        val events = listOf(fg("a", 100), fg("b", 300), fg("c", 200))
        assertEquals("b", ForegroundEvents.latestNew(events, afterMs = 0)?.packageName)
    }

    @Test
    fun ignoresEventsAlreadyHandled() {
        val events = listOf(fg("a", 100), fg("b", 300))
        assertEquals("b", ForegroundEvents.latestNew(events, afterMs = 200)?.packageName)
        assertNull(ForegroundEvents.latestNew(events, afterMs = 300))
    }

    @Test
    fun ignoresAppsLeavingTheForeground() {
        val events = listOf(fg("a", 100), UsageEvent("b", 500, foreground = false))
        assertEquals("a", ForegroundEvents.latestNew(events, afterMs = 0)?.packageName)
    }

    @Test
    fun reportsNothingForNoEvents() {
        assertNull(ForegroundEvents.latestNew(emptyList(), afterMs = 0))
    }
}
