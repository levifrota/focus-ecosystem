package app.focus.blocker

import android.content.Context
import android.graphics.Color
import org.json.JSONObject

/** Strings, colors and text size pushed from the web app; English defaults keep the block screen usable before that. */
data class UiConfig(
    val strings: Map<String, String>,
    val surface: Int,
    val onSurface: Int,
    val onSurfaceMuted: Int,
    val accent: Int,
    val onAccent: Int,
    val border: Int,
    val fontScale: Float,
) {
    fun text(key: String, vararg args: Pair<String, String>): String {
        var value = strings[key] ?: DEFAULT_STRINGS[key] ?: key
        args.forEach { (name, replacement) -> value = value.replace("{$name}", replacement) }
        return value
    }

    companion object {
        val DEFAULT_STRINGS = mapOf(
            "block.title" to "Blocked during focus",
            "block.body" to "{app} is blocked until your focus phase ends.",
            "block.home" to "Back to home",
            "mindful.title" to "Pause before opening {app}",
            "lock.title" to "Phone locked",
            "lock.body" to "Locked for another {time}.",
            "lock.unlock" to "Unlock with password",
            "lock.password" to "Password",
            "lock.submit" to "Unlock",
            "lock.wrong" to "Wrong password.",
            "mindful.prompt" to "Take a breath. Is this what you want to do right now?",
            "mindful.wait" to "You can continue in {seconds} seconds",
            "mindful.ready" to "You can continue now.",
            "mindful.continue" to "Continue to {app}",
            "mindful.back" to "Go back",
            "notification.title" to "Focus is guarding your apps",
            "notification.text" to "Blocking is active on this device.",
        )

        fun default() = UiConfig(
            strings = emptyMap(),
            surface = Color.parseColor("#ffffff"),
            onSurface = Color.parseColor("#18181b"),
            onSurfaceMuted = Color.parseColor("#52525b"),
            accent = Color.parseColor("#4338ca"),
            onAccent = Color.parseColor("#ffffff"),
            border = Color.parseColor("#71717a"),
            fontScale = 1f,
        )

        fun fromJson(json: JSONObject): UiConfig {
            val base = default()
            val strings = json.optJSONObject("strings")?.let { obj ->
                obj.keys().asSequence().associateWith { obj.getString(it) }
            } ?: emptyMap()
            val theme = json.optJSONObject("theme")

            fun color(key: String, fallback: Int): Int =
                runCatching { Color.parseColor(theme?.getString(key)) }.getOrDefault(fallback)

            return UiConfig(
                strings = strings,
                surface = color("surface", base.surface),
                onSurface = color("onSurface", base.onSurface),
                onSurfaceMuted = color("onSurfaceMuted", base.onSurfaceMuted),
                accent = color("accent", base.accent),
                onAccent = color("onAccent", base.onAccent),
                border = color("border", base.border),
                fontScale = json.optDouble("fontScale", 1.0).toFloat().coerceIn(0.5f, 3f),
            )
        }
    }
}

class UiConfigStore(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("focus_blocker_ui", Context.MODE_PRIVATE)

    fun save(json: JSONObject) = prefs.edit().putString("config", json.toString()).apply()

    fun load(): UiConfig =
        prefs.getString("config", null)
            ?.let { runCatching { UiConfig.fromJson(JSONObject(it)) }.getOrNull() }
            ?: UiConfig.default()
}
