package app.focus.blocker

import android.content.Context
import android.content.Intent
import android.provider.AlarmClock
import android.provider.Telephony
import android.telecom.TelecomManager

/** Apps that stay usable during a full-phone lock: calls, messages, alarms and system dialogs, plus the user's picks. */
object LockAllowlist {
    private val ALWAYS = setOf(
        "android",
        "com.android.systemui",
        "com.android.permissioncontroller",
        "com.google.android.permissioncontroller",
        "com.android.phone",
        "com.android.server.telecom",
        "com.android.incallui",
        "com.samsung.android.incallui",
        "com.android.dialer",
        "com.google.android.dialer",
        "com.samsung.android.dialer",
        "com.android.emergency",
    )

    private var cached: Set<String> = emptySet()
    private var cachedAtMs = 0L

    fun resolve(context: Context, extras: Set<String>, nowMs: Long = System.currentTimeMillis()): Set<String> {
        if (nowMs - cachedAtMs > CACHE_MS) {
            cached = ALWAYS + systemChoices(context)
            cachedAtMs = nowMs
        }
        return cached + extras
    }

    private fun systemChoices(context: Context): Set<String> {
        val choices = mutableSetOf<String>()
        runCatching { context.getSystemService(TelecomManager::class.java)?.defaultDialerPackage }.getOrNull()?.let(choices::add)
        runCatching { Telephony.Sms.getDefaultSmsPackage(context) }.getOrNull()?.let(choices::add)
        context.packageManager
            .queryIntentActivities(Intent(AlarmClock.ACTION_SHOW_ALARMS), 0)
            .forEach { choices += it.activityInfo.packageName }
        return choices
    }

    private const val CACHE_MS = 60_000L
}
