package app.focus.blocker

import android.animation.ObjectAnimator
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.CountDownTimer
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import app.focus.policy.LockPassword
import app.focus.policy.LockSpec

/** Full-screen stop sign shown over a blocked app: strict (home only) or mindful (breathe, then choose). */
class BlockActivity : Activity() {
    private var countdown: CountDownTimer? = null
    private var lockCountdown: CountDownTimer? = null
    private lateinit var blockedPackage: String

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        blockedPackage = intent.getStringExtra(EXTRA_PACKAGE) ?: return finish()
        val mindful = intent.getBooleanExtra(EXTRA_MINDFUL, false)
        val delaySec = intent.getIntExtra(EXTRA_DELAY_SEC, 10)
        val policy = if (intent.getBooleanExtra(EXTRA_LOCKED, false)) PolicyStore(this).load() else null
        val locked = policy?.lock != null

        val ui = UiConfigStore(this).load()
        val appName = labelOf(blockedPackage)
        window.statusBarColor = ui.surface
        window.navigationBarColor = ui.surface

        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(24), dp(48), dp(24), dp(24))
        }

        val titleText = when {
            locked -> ui.text("lock.title")
            mindful -> ui.text("mindful.title", "app" to appName)
            else -> ui.text("block.title")
        }
        val title = text(ui, titleText, 28f, bold = true).also {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) it.isAccessibilityHeading = true
        }
        column.addView(title)
        var lockStatus: TextView? = null
        when {
            locked -> {
                lockStatus = text(ui, ui.text("lock.body", "time" to formatRemaining(policy!!.endsAtMs - System.currentTimeMillis())), 18f, margin = 16)
                column.addView(lockStatus)
            }
            !mindful -> column.addView(text(ui, ui.text("block.body", "app" to appName), 18f, margin = 16))
        }

        var continueButton: Button? = null
        var status: TextView? = null
        if (mindful) {
            column.addView(text(ui, ui.text("mindful.prompt"), 18f, margin = 24))
            column.addView(breathingCircle(ui))
            status = text(ui, ui.text("mindful.wait", "seconds" to delaySec.toString()), 16f, margin = 16).also {
                it.accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            }
            column.addView(status)
            continueButton = button(ui, ui.text("mindful.continue", "app" to appName), primary = false).also {
                it.isEnabled = false
                it.setOnClickListener { continueToApp() }
                column.addView(it)
            }
        }

        val backLabel = if (mindful) ui.text("mindful.back") else ui.text("block.home")
        column.addView(button(ui, backLabel, primary = true).also { it.setOnClickListener { goHome() } })
        if (locked) addUnlockForm(column, ui, policy!!.lock!!, policy.sessionId)

        setContentView(ScrollView(this).apply {
            setBackgroundColor(ui.surface)
            isFillViewport = true
            addView(column)
        })
        title.announceForAccessibility(title.text)

        if (mindful) {
            countdown = object : CountDownTimer(delaySec * 1000L, 1000L) {
                override fun onTick(remainingMs: Long) {
                    val seconds = (remainingMs + 999) / 1000
                    status?.text = ui.text("mindful.wait", "seconds" to seconds.toString())
                }

                override fun onFinish() {
                    status?.text = ui.text("mindful.ready")
                    continueButton?.isEnabled = true
                }
            }.start()
        }

        if (locked) {
            lockCountdown = object : CountDownTimer(policy!!.endsAtMs - System.currentTimeMillis(), 1000L) {
                override fun onTick(remainingMs: Long) {
                    lockStatus?.text = ui.text("lock.body", "time" to formatRemaining(remainingMs))
                }

                override fun onFinish() = finish()
            }.start()
        }

        registerBackHandler()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        recreate()
    }

    override fun onDestroy() {
        lockCountdown?.cancel()
        countdown?.cancel()
        super.onDestroy()
    }

    private fun registerBackHandler() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                OnBackInvokedCallback { goHome() },
            )
        }
    }

    @Deprecated("Used below API 33; newer versions use the back invoked callback")
    override fun onBackPressed() = goHome()

    private fun goHome() {
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finish()
    }

    private fun continueToApp() {
        Enforcer.grant(this, blockedPackage)
        packageManager.getLaunchIntentForPackage(blockedPackage)?.let { startActivity(it) }
        finish()
    }

    private fun formatRemaining(ms: Long): String {
        val totalSec = (ms.coerceAtLeast(0) + 999) / 1000
        val hours = totalSec / 3600
        val minutes = totalSec % 3600 / 60
        val seconds = totalSec % 60
        return if (hours > 0) "%d:%02d:%02d".format(hours, minutes, seconds) else "%d:%02d".format(minutes, seconds)
    }

    /** Password escape hatch: verifies the hash on a worker thread because PBKDF2 is deliberately slow. */
    private fun addUnlockForm(column: LinearLayout, ui: UiConfig, lock: LockSpec, sessionId: String?) {
        if (sessionId == null) return
        val form = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
        }
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            hint = ui.text("lock.password")
            contentDescription = ui.text("lock.password")
            textSize = 18f * ui.fontScale
            setTextColor(ui.onSurface)
            setHintTextColor(ui.onSurfaceMuted)
            minimumHeight = dp(56)
            setPadding(dp(16), dp(8), dp(16), dp(8))
            background = GradientDrawable().apply {
                cornerRadius = dp(12).toFloat()
                setColor(ui.surface)
                setStroke(dp(2), ui.border)
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(16) }
        }
        val error = text(ui, "", 16f, margin = 8).also {
            it.setTextColor(Color.parseColor("#b3261e"))
            it.accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_ASSERTIVE
        }
        val submit = button(ui, ui.text("lock.submit"), primary = false)
        submit.setOnClickListener {
            val typed = input.text.toString()
            submit.isEnabled = false
            Thread {
                val ok = LockPassword.verify(lock, typed)
                runOnUiThread {
                    if (ok) {
                        PolicyStore(this).unlockedSessionId = sessionId
                        finish()
                    } else {
                        error.text = ui.text("lock.wrong")
                        input.text.clear()
                        // A short pause between attempts keeps guessing slow.
                        submit.postDelayed({ submit.isEnabled = true }, 2_000)
                    }
                }
            }.start()
        }
        form.addView(input)
        form.addView(error)
        form.addView(submit)

        val reveal = button(ui, ui.text("lock.unlock"), primary = false)
        reveal.setOnClickListener {
            reveal.visibility = View.GONE
            form.visibility = View.VISIBLE
            input.requestFocus()
        }
        column.addView(reveal)
        column.addView(form)
    }

    private fun labelOf(packageName: String): String =
        runCatching {
            packageManager.getApplicationLabel(packageManager.getApplicationInfo(packageName, 0)).toString()
        }.getOrDefault(packageName)

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

    private fun text(ui: UiConfig, value: String, sizeSp: Float, bold: Boolean = false, margin: Int = 0) =
        TextView(this).apply {
            text = value
            textSize = sizeSp * ui.fontScale
            setTextColor(if (bold) ui.onSurface else ui.onSurfaceMuted)
            gravity = Gravity.CENTER
            if (bold) setTypeface(typeface, Typeface.BOLD)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply { topMargin = dp(margin) }
        }

    private fun button(ui: UiConfig, label: String, primary: Boolean) = Button(this).apply {
        text = label
        textSize = 16f * ui.fontScale
        isAllCaps = false
        minimumHeight = dp(56)
        setTextColor(if (primary) ui.onAccent else ui.onSurface)
        background = GradientDrawable().apply {
            cornerRadius = dp(12).toFloat()
            setColor(if (primary) ui.accent else ui.surface)
            setStroke(dp(2), if (primary) ui.accent else ui.border)
        }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT,
        ).apply { topMargin = dp(16) }
    }

    private fun breathingCircle(ui: UiConfig): View {
        val circle = View(this).apply {
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.TRANSPARENT)
                setStroke(dp(4), ui.accent)
            }
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            layoutParams = LinearLayout.LayoutParams(dp(96), dp(96)).apply { topMargin = dp(24) }
        }
        // Respect the system "remove animations" setting.
        val animationsOn = Settings.Global.getFloat(contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) != 0f
        if (animationsOn) {
            listOf(View.SCALE_X, View.SCALE_Y).forEach { property ->
                ObjectAnimator.ofFloat(circle, property, 0.7f, 1.1f).apply {
                    duration = 4_000
                    repeatMode = ObjectAnimator.REVERSE
                    repeatCount = ObjectAnimator.INFINITE
                    start()
                }
            }
        }
        return circle
    }

    companion object {
        const val EXTRA_PACKAGE = "package"
        const val EXTRA_MINDFUL = "mindful"
        const val EXTRA_DELAY_SEC = "delay_sec"
        const val EXTRA_LOCKED = "locked"
    }
}
