package app.focus.blocker

import android.content.Context
import android.content.SharedPreferences
import app.focus.policy.BlockMode
import app.focus.policy.Policy
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** Everything enforcement needs is persisted, so blocking keeps working when the WebView process is gone. */
class PolicyStore(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    fun load(): Policy? {
        val raw = prefs.getString(KEY_POLICY, null) ?: return null
        return runCatching {
            val json = JSONObject(raw)
            val packages = json.getJSONArray("packages")
            Policy(
                mode = BlockMode.valueOf(json.getString("mode")),
                packages = (0 until packages.length()).map { packages.getString(it) }.toSet(),
                endsAtMs = json.getLong("endsAtMs"),
                mindfulDelaySec = json.optInt("mindfulDelaySec", 10),
                graceMs = json.optLong("graceMs", 5 * 60_000),
            )
        }.getOrNull()
    }

    fun save(policy: Policy?) {
        val editor = prefs.edit()
        if (policy == null) {
            editor.remove(KEY_POLICY)
        } else {
            val json = JSONObject()
                .put("mode", policy.mode.name)
                .put("packages", JSONArray(policy.packages.toList()))
                .put("endsAtMs", policy.endsAtMs)
                .put("mindfulDelaySec", policy.mindfulDelaySec)
                .put("graceMs", policy.graceMs)
            editor.putString(KEY_POLICY, json.toString())
        }
        editor.apply()
    }

    fun allowances(): Map<String, Long> {
        val raw = prefs.getString(KEY_ALLOWANCES, null) ?: return emptyMap()
        return runCatching {
            val json = JSONObject(raw)
            json.keys().asSequence().associateWith { json.getLong(it) }
        }.getOrDefault(emptyMap())
    }

    fun saveAllowances(allowances: Map<String, Long>) {
        val json = JSONObject()
        allowances.forEach { (pkg, until) -> json.put(pkg, until) }
        prefs.edit().putString(KEY_ALLOWANCES, json.toString()).apply()
    }

    var enforcementEnabled: Boolean
        get() = prefs.getBoolean(KEY_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_ENABLED, value).apply()

    val deviceId: String
        get() = prefs.getString(KEY_DEVICE_ID, null) ?: UUID.randomUUID().toString().also {
            prefs.edit().putString(KEY_DEVICE_ID, it).apply()
        }

    companion object {
        private const val FILE = "focus_blocker"
        private const val KEY_POLICY = "policy"
        private const val KEY_ALLOWANCES = "allowances"
        private const val KEY_ENABLED = "enforcement_enabled"
        private const val KEY_DEVICE_ID = "device_id"
    }
}
