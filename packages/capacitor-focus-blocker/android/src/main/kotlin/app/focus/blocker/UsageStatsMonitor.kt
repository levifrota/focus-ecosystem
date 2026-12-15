package app.focus.blocker

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import app.focus.policy.ForegroundEvents
import app.focus.policy.UsageEvent

/** Fallback detector for when the accessibility service is off; polls usage events and handles each app switch once. */
class UsageStatsMonitor(private val context: Context) {
    private val handler = Handler(Looper.getMainLooper())
    private val overlayAnchor = OverlayAnchor(context)
    private var handledUntilMs = System.currentTimeMillis()

    private val tick = object : Runnable {
        override fun run() {
            runCatching { poll() }
            handler.postDelayed(this, POLL_MS)
        }
    }

    fun start() {
        handledUntilMs = System.currentTimeMillis()
        handler.removeCallbacks(tick)
        handler.post(tick)
    }

    fun stop() {
        handler.removeCallbacks(tick)
        overlayAnchor.remove()
    }

    private fun poll() {
        // Starting the block screen from a service needs a visible overlay window on recent Android versions.
        overlayAnchor.ensure()
        if (FocusRuntime.accessibilityConnected && FocusRuntime.accessibilityEnabled(context)) return

        val manager = context.getSystemService(UsageStatsManager::class.java) ?: return
        val now = System.currentTimeMillis()
        val events = manager.queryEvents(minOf(handledUntilMs, now) - OVERLAP_MS, now) ?: return

        val seen = mutableListOf<UsageEvent>()
        val raw = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(raw)
            val resumed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                raw.eventType == UsageEvents.Event.ACTIVITY_RESUMED
            } else {
                @Suppress("DEPRECATION")
                raw.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
            }
            seen += UsageEvent(raw.packageName, raw.timeStamp, resumed)
        }

        val latest = ForegroundEvents.latestNew(seen, handledUntilMs) ?: return
        handledUntilMs = latest.timestampMs
        Enforcer.onForegroundApp(context, latest.packageName)
    }

    private companion object {
        const val POLL_MS = 500L
        const val OVERLAP_MS = 1_000L
    }
}
