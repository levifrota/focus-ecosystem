package app.focus.blocker

import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Handler
import android.os.Looper

/** Fallback detector for when the accessibility service is not enabled; polls recent usage events. */
class UsageStatsMonitor(private val context: Context) {
    private val handler = Handler(Looper.getMainLooper())
    private var lastPackage: String? = null

    private val tick = object : Runnable {
        override fun run() {
            poll()
            handler.postDelayed(this, POLL_MS)
        }
    }

    fun start() {
        handler.removeCallbacks(tick)
        handler.post(tick)
    }

    fun stop() = handler.removeCallbacks(tick)

    @Suppress("DEPRECATION")
    private fun poll() {
        if (FocusRuntime.accessibilityConnected) return
        val manager = context.getSystemService(UsageStatsManager::class.java) ?: return
        val now = System.currentTimeMillis()
        val events = runCatching { manager.queryEvents(now - WINDOW_MS, now) }.getOrNull() ?: return

        val event = UsageEvents.Event()
        var current: String? = null
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) current = event.packageName
        }
        if (current != null && current != lastPackage) {
            lastPackage = current
            Enforcer.onForegroundApp(context, current)
        }
    }

    private companion object {
        const val POLL_MS = 1_000L
        const val WINDOW_MS = 10_000L
    }
}
