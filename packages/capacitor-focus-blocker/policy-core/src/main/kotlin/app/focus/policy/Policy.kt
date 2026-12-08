package app.focus.policy

enum class BlockMode { STRICT, MINDFUL }

/** What the shared focus session asks this device to enforce right now. */
data class Policy(
    val mode: BlockMode,
    val packages: Set<String>,
    val endsAtMs: Long,
    val mindfulDelaySec: Int = 10,
    val graceMs: Long = 5 * 60_000,
)

sealed interface Decision {
    data object Allow : Decision
    data object Block : Decision
    data class Mindful(val delaySec: Int) : Decision
}

class PolicyEngine(private val ignoredPackages: Set<String>) {

    fun decide(packageName: String, policy: Policy?, nowMs: Long, allowances: Map<String, Long>): Decision {
        if (policy == null || nowMs >= policy.endsAtMs) return Decision.Allow
        if (packageName in ignoredPackages || packageName !in policy.packages) return Decision.Allow

        return when (policy.mode) {
            BlockMode.STRICT -> Decision.Block
            BlockMode.MINDFUL ->
                if ((allowances[packageName] ?: 0L) > nowMs) Decision.Allow else Decision.Mindful(policy.mindfulDelaySec)
        }
    }

    /** Allowances after the user chose to continue; expired entries are dropped. Strict mode never grants. */
    fun grant(packageName: String, policy: Policy, nowMs: Long, allowances: Map<String, Long>): Map<String, Long> {
        val active = allowances.filterValues { it > nowMs }
        if (policy.mode != BlockMode.MINDFUL || packageName !in policy.packages) return active
        return active + (packageName to minOf(nowMs + policy.graceMs, policy.endsAtMs))
    }
}

/** Mirrors `shouldBlock` from the shared TypeScript core so every client agrees on when blocking applies. */
object SessionPolicyMapper {
    fun fromSession(session: Map<String, Any?>, blocklist: Map<String, Any?>?, nowMs: Long): Policy? {
        if (session["status"] != "running" || session["phase"] != "focus") return null
        val mode = when (session["blockMode"]) {
            "strict" -> BlockMode.STRICT
            "mindful" -> BlockMode.MINDFUL
            else -> return null
        }
        val endsAt = (session["phaseEndsAt"] as? Number)?.toLong() ?: return null
        if (nowMs >= endsAt || session["blocklistId"] == null) return null

        val packages = (blocklist?.get("androidPackages") as? List<*>)?.filterIsInstance<String>()?.toSet().orEmpty()
        if (packages.isEmpty()) return null
        return Policy(mode, packages, endsAt)
    }
}
