package app.focus.blocker

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent

/** Process-wide flags the plugin and the polling fallback read. */
object FocusRuntime {
    @Volatile
    var accessibilityConnected = false
}

class FocusAccessibilityService : AccessibilityService() {
    override fun onServiceConnected() {
        super.onServiceConnected()
        FocusRuntime.accessibilityConnected = true
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val packageName = event.packageName?.toString() ?: return
        runCatching { Enforcer.onForegroundApp(this, packageName) }
            .onFailure { android.util.Log.e("FocusBlocker", "enforcement failed for $packageName", it) }
    }

    override fun onInterrupt() = Unit

    override fun onUnbind(intent: Intent?): Boolean {
        FocusRuntime.accessibilityConnected = false
        return super.onUnbind(intent)
    }
}
