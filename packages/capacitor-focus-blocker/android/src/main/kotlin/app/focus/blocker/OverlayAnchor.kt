package app.focus.blocker

import android.content.Context
import android.graphics.PixelFormat
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager

/**
 * A 1px, untouchable overlay window. Android only lets a service start activities from the background while its
 * app has a visible overlay, which the block screen needs when the accessibility service is not in use.
 */
class OverlayAnchor(private val context: Context) {
    private val windowManager = context.getSystemService(WindowManager::class.java)
    private var view: View? = null

    fun ensure() {
        if (view != null || !Settings.canDrawOverlays(context)) return
        val anchor = View(context)
        val params = WindowManager.LayoutParams(
            1,
            1,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        ).apply { gravity = Gravity.TOP or Gravity.START }
        runCatching { windowManager.addView(anchor, params) }.onSuccess { view = anchor }
    }

    fun remove() {
        view?.let { runCatching { windowManager.removeView(it) } }
        view = null
    }
}
