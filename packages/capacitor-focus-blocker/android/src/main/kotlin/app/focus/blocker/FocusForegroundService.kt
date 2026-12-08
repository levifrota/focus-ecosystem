package app.focus.blocker

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

class FocusForegroundService : Service() {
    private var listener: SessionListener? = null
    private var monitor: UsageStatsMonitor? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        startInForeground()
        if (listener == null) listener = SessionListener(this, PolicyStore(this)).also { it.start() }
        if (monitor == null) monitor = UsageStatsMonitor(this).also { it.start() }
        running = true
        return START_STICKY
    }

    override fun onDestroy() {
        running = false
        listener?.stop()
        monitor?.stop()
        listener = null
        monitor = null
        super.onDestroy()
    }

    private fun startInForeground() {
        val manager = getSystemService(NotificationManager::class.java)
        val ui = UiConfigStore(this).load()
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, ui.text("notification.title"), NotificationManager.IMPORTANCE_LOW),
        )

        val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
            PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE)
        }
        val notification = Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
            .setContentTitle(ui.text("notification.title"))
            .setContentText(ui.text("notification.text"))
            .setOngoing(true)
            .setContentIntent(open)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    companion object {
        const val ACTION_STOP = "app.focus.blocker.STOP"
        private const val CHANNEL_ID = "focus_guard"
        private const val NOTIFICATION_ID = 4101

        @Volatile
        var running = false
            private set

        fun start(context: Context) {
            context.startForegroundService(Intent(context, FocusForegroundService::class.java))
        }

        fun stop(context: Context) {
            context.startService(Intent(context, FocusForegroundService::class.java).setAction(ACTION_STOP))
        }
    }
}
