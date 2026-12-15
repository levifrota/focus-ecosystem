package app.focus.blocker

import android.content.Context
import android.content.Intent
import android.util.Log
import android.view.inputmethod.InputMethodManager
import app.focus.policy.BlockMode
import app.focus.policy.BlockScope
import app.focus.policy.Decision
import app.focus.policy.PolicyEngine

/** Single entry point for "this app just came to the foreground", whichever detector noticed it. */
object Enforcer {
    private var lastShownPackage: String? = null
    private var lastShownAtMs = 0L

    fun onForegroundApp(context: Context, packageName: String, nowMs: Long = System.currentTimeMillis()) {
        val app = context.applicationContext
        val store = PolicyStore(app)
        val policy = store.load()
        val allowed = if (policy?.scope == BlockScope.ALL) LockAllowlist.resolve(app, store.lockAllowedApps, nowMs) else emptySet()
        val decision = engine(app).decide(packageName, policy, nowMs, store.allowances(), store.mindfulApps, allowed)

        if (policy != null || decision != Decision.Allow) {
            Log.i("FocusBlocker", "$packageName -> $decision (scope=${policy?.scope} packages=${policy?.packages?.size} locked=${policy?.lock != null})")
        }
        val locked = policy?.lock != null && nowMs < policy.endsAtMs
        when (decision) {
            Decision.Allow -> Unit
            Decision.Block -> show(app, packageName, mindful = false, delaySec = 0, locked = locked, nowMs = nowMs)
            is Decision.Mindful -> show(app, packageName, mindful = true, delaySec = decision.delaySec, locked = false, nowMs = nowMs)
        }
    }

    /** Called when the user chooses to continue after a mindful pause. */
    fun grant(context: Context, packageName: String, nowMs: Long = System.currentTimeMillis()) {
        val app = context.applicationContext
        val store = PolicyStore(app)
        val policy = store.load()
        val engine = engine(app)
        val listedMindful = policy != null && policy.mode == BlockMode.MINDFUL && packageName in policy.packages
        store.saveAllowances(
            if (listedMindful) engine.grant(packageName, policy!!, nowMs, store.allowances())
            else engine.grantStanding(packageName, store.mindfulApps, nowMs, store.allowances()),
        )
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

    private fun show(context: Context, packageName: String, mindful: Boolean, delaySec: Int, locked: Boolean, nowMs: Long) {
        // Foreground events can fire several times while a window opens.
        if (packageName == lastShownPackage && nowMs - lastShownAtMs < DEBOUNCE_MS) return
        lastShownPackage = packageName
        lastShownAtMs = nowMs

        val intent = Intent(context, BlockActivity::class.java)
            .putExtra(BlockActivity.EXTRA_PACKAGE, packageName)
            .putExtra(BlockActivity.EXTRA_MINDFUL, mindful)
            .putExtra(BlockActivity.EXTRA_DELAY_SEC, delaySec)
            .putExtra(BlockActivity.EXTRA_LOCKED, locked)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        // Android may refuse background launches; say so instead of failing silently.
        runCatching { context.startActivity(intent) }
            .onFailure { Log.e("FocusBlocker", "could not open the block screen for $packageName", it) }
    }

    private const val DEBOUNCE_MS = 1_500L
}
