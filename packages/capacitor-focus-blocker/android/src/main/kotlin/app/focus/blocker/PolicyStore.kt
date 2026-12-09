package app.focus.blocker

import android.content.Context
import android.content.SharedPreferences
import app.focus.policy.BlockMode
import app.focus.policy.BlockScope
import app.focus.policy.LockSpec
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
            val lock = json.optJSONObject("lock")?.let {
                LockSpec(it.getString("salt"), it.getString("hash"), it.getInt("iterations"))
            }
            Policy(
                mode = BlockMode.valueOf(json.getString("mode")),
                packages = (0 until packages.length()).map { packages.getString(it) }.toSet(),
                endsAtMs = json.getLong("endsAtMs"),
                mindfulDelaySec = json.optInt("mindfulDelaySec", 10),
                graceMs = json.optLong("graceMs", 5 * 60_000),
                scope = BlockScope.valueOf(json.optString("scope", BlockScope.LIST.name)),
                sessionId = json.optString("sessionId").ifEmpty { null },
                lock = lock,
            )
        }.getOrNull()?.takeUnless { it.sessionId != null && it.sessionId == unlockedSessionId }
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
                .put("scope", policy.scope.name)
                .put("sessionId", policy.sessionId ?: "")
            policy.lock?.let {
                json.put("lock", JSONObject().put("salt", it.salt).put("hash", it.hash).put("iterations", it.iterations))
            }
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

    /** The session whose lock the user opened with the password on this phone; it stays open until that session ends. */
    var unlockedSessionId: String?
        get() = prefs.getString(KEY_UNLOCKED, null)
        set(value) = prefs.edit().putString(KEY_UNLOCKED, value).apply()

    /** Apps that always get a mindful pause, with or without a focus session. */
    var mindfulApps: Set<String>
        get() = readSet(KEY_MINDFUL)
        set(value) = writeSet(KEY_MINDFUL, value)

    /** Apps the user keeps usable during a full-phone lock, on top of the built-in essentials. */
    var lockAllowedApps: Set<String>
        get() = readSet(KEY_LOCK_ALLOWED)
        set(value) = writeSet(KEY_LOCK_ALLOWED, value)

    private fun readSet(key: String): Set<String> {
        val raw = prefs.getString(key, null) ?: return emptySet()
        return runCatching {
            val array = JSONArray(raw)
            (0 until array.length()).map { array.getString(it) }.toSet()
        }.getOrDefault(emptySet())
    }

    private fun writeSet(key: String, value: Set<String>) {
        prefs.edit().putString(key, JSONArray(value.toList()).toString()).apply()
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
        private const val KEY_UNLOCKED = "unlocked_session"
        private const val KEY_MINDFUL = "mindful_apps"
        private const val KEY_LOCK_ALLOWED = "lock_allowed_apps"
    }
}
