package app.focus.policy

data class UsageEvent(val packageName: String, val timestampMs: Long, val foreground: Boolean)

object ForegroundEvents {
    /** The app that most recently came to the foreground after [afterMs], so each switch is handled exactly once. */
    fun latestNew(events: List<UsageEvent>, afterMs: Long): UsageEvent? =
        events.filter { it.foreground && it.timestampMs > afterMs }.maxByOrNull { it.timestampMs }
}
