package app.focus.blocker

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Restores enforcement after a reboot if the user had it switched on. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        if (PolicyStore(context).enforcementEnabled) FocusForegroundService.start(context)
    }
}
