package app.focus.blocker

import android.content.Context
import android.content.Intent
import android.util.Log
import android.view.inputmethod.InputMethodManager
import app.focus.policy.Decision
import app.focus.policy.PolicyEngine

/** Single entry point for "this app just came to the foreground", whichever detector noticed it. */
object Enforcer {
    private var lastShownPackage: String? = null
    private var lastShownAtMs = 0L

    fun onForegroundApp(context: Context, packageName: String, nowMs: Long = System.currentTimeMillis()) {
        val app = context.applicationContext
        val store = PolicyStore(app)
        val decision = engine(app).decide(packageName, store.load(), nowMs, store.allowances())

        if (decision != Decision.Allow) Log.i("FocusBlocker", "$packageName -> $decision")
        when (decision) {
            Decision.Allow -> Unit
            Decision.Block -> show(app, packageName, mindful = false, delaySec = 0, nowMs = nowMs)
            is Decision.Mindful -> show(app, packageName, mindful = true, delaySec = decision.delaySec, nowMs = nowMs)
        }
    }

    /** Called when the user chooses to continue after a mindful pause. */
    fun grant(context: Context, packageName: String, nowMs: Long = System.currentTimeMillis()) {
        val app = context.applicationContext
        val store = PolicyStore(app)
        val policy = store.load() ?: return
        store.saveAllowances(engine(app).grant(packageName, policy, nowMs, store.allowances()))
    }

    private fun engine(context: Context) = PolicyEngine(ignoredPackages(context))

    /** Packages that must never be covered, otherwise the user could be locked out of the phone. */
    private fun ignoredPackages(context: Context): Set<String> {
        val ignored = mutableSetOf(context.packageName, "com.android.systemui", "com.android.settings")

        val home = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        context.packageManager.queryIntentActivities(home, 0).forEach { ignored += it.activityInfo.packageName }

        context.getSystemService(InputMethodManager::class.java)
            ?.enabledInputMethodList
            ?.forEach { ignored += it.packageName }
        return ignored
    }

    private fun show(context: Context, packageName: String, mindful: Boolean, delaySec: Int, nowMs: Long) {
        // Foreground events can fire several times while a window opens.
        if (packageName == lastShownPackage && nowMs - lastShownAtMs < DEBOUNCE_MS) return
        lastShownPackage = packageName
        lastShownAtMs = nowMs

        val intent = Intent(context, BlockActivity::class.java)
            .putExtra(BlockActivity.EXTRA_PACKAGE, packageName)
            .putExtra(BlockActivity.EXTRA_MINDFUL, mindful)
            .putExtra(BlockActivity.EXTRA_DELAY_SEC, delaySec)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        context.startActivity(intent)
    }

    private const val DEBOUNCE_MS = 1_500L
}
