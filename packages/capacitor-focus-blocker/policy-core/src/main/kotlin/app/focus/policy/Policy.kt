package app.focus.policy

enum class BlockMode { STRICT, MINDFUL }

/** LIST blocks the session's packages; ALL blocks every app except the allowed ones. */
enum class BlockScope { LIST, ALL }

/** Salted PBKDF2-SHA256 of the lock password, exactly as the web client stores it. */
data class LockSpec(val salt: String, val hash: String, val iterations: Int)

/** What the shared focus session asks this device to enforce right now. */
data class Policy(
    val mode: BlockMode,
    val packages: Set<String>,
    val endsAtMs: Long,
    val mindfulDelaySec: Int = 10,
    val graceMs: Long = 5 * 60_000,
    val scope: BlockScope = BlockScope.LIST,
    val sessionId: String? = null,
    val lock: LockSpec? = null,
)

sealed interface Decision {
    data object Allow : Decision
    data object Block : Decision
    data class Mindful(val delaySec: Int) : Decision
}

class PolicyEngine(private val ignoredPackages: Set<String>) {
    private companion object {
        const val DEFAULT_DELAY_SEC = 10
        const val STANDING_GRACE_MS = 5 * 60_000L
    }


    /**
     * [allowed] are the apps a full-phone lock leaves usable; [standing] are apps that always get a mindful
     * pause, session or not.
     */
    fun decide(
        packageName: String,
        policy: Policy?,
        nowMs: Long,
        allowances: Map<String, Long>,
        standing: Set<String> = emptySet(),
        allowed: Set<String> = emptySet(),
    ): Decision {
        if (packageName in ignoredPackages) return Decision.Allow
        val active = policy?.takeIf { nowMs < it.endsAtMs }

        if (active != null && active.scope == BlockScope.ALL) {
            return if (packageName in allowed) Decision.Allow else Decision.Block
        }
        if (active != null && packageName in active.packages) {
            return when (active.mode) {
                BlockMode.STRICT -> Decision.Block
                BlockMode.MINDFUL -> pauseUnlessAllowed(packageName, active.mindfulDelaySec, nowMs, allowances)
            }
        }
        if (packageName in standing) {
            return pauseUnlessAllowed(packageName, active?.mindfulDelaySec ?: DEFAULT_DELAY_SEC, nowMs, allowances)
        }
        return Decision.Allow
    }

    private fun pauseUnlessAllowed(packageName: String, delaySec: Int, nowMs: Long, allowances: Map<String, Long>) =
        if ((allowances[packageName] ?: 0L) > nowMs) Decision.Allow else Decision.Mindful(delaySec)

    /** Grace window after the user chose to continue to a standing-pause app. */
    fun grantStanding(
        packageName: String,
        standing: Set<String>,
        nowMs: Long,
        allowances: Map<String, Long>,
        graceMs: Long = STANDING_GRACE_MS,
    ): Map<String, Long> {
        val active = allowances.filterValues { it > nowMs }
        if (packageName !in standing) return active
        return active + (packageName to nowMs + graceMs)
    }

    /** Allowances after the user chose to continue; expired entries are dropped. Strict mode never grants. */
    fun grant(packageName: String, policy: Policy, nowMs: Long, allowances: Map<String, Long>): Map<String, Long> {
        val active = allowances.filterValues { it > nowMs }
        if (policy.mode != BlockMode.MINDFUL || packageName !in policy.packages) return active
        return active + (packageName to minOf(nowMs + policy.graceMs, policy.endsAtMs))
    }
}

/** Verifies a lock password against the stored PBKDF2 hash; any malformed input simply fails. */
object LockPassword {
    private const val HASH_BYTES = 32

    fun verify(lock: LockSpec, password: String): Boolean = runCatching {
        if (password.isEmpty()) return false
        val decoder = java.util.Base64.getDecoder()
        val expected = decoder.decode(lock.hash)
        if (expected.size != HASH_BYTES) return false
        val spec = javax.crypto.spec.PBEKeySpec(password.toCharArray(), decoder.decode(lock.salt), lock.iterations, expected.size * 8)
        val derived = javax.crypto.SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
        java.security.MessageDigest.isEqual(derived, expected)
    }.getOrDefault(false)
}

/** Mirrors `shouldBlock` from the shared TypeScript core so every client agrees on when blocking applies. */
object SessionPolicyMapper {
    fun fromSession(session: Map<String, Any?>, blocklist: Map<String, Any?>?, nowMs: Long): Policy? {
        if (session["status"] != "running" || session["phase"] != "focus") return null
        val endsAt = (session["phaseEndsAt"] as? Number)?.toLong() ?: return null
        if (nowMs >= endsAt) return null

        val lock = parseLock(session["lock"])
        val sessionId = session["sessionId"] as? String
        if (lock != null) {
            val (spec, scope) = lock
            if (scope == BlockScope.ALL) {
                return Policy(BlockMode.STRICT, emptySet(), endsAt, scope = scope, sessionId = sessionId, lock = spec)
            }
            val packages = packagesOf(blocklist, session)
            if (packages.isEmpty()) return null
            return Policy(BlockMode.STRICT, packages, endsAt, scope = scope, sessionId = sessionId, lock = spec)
        }

        val mode = when (session["blockMode"]) {
            "strict" -> BlockMode.STRICT
            "mindful" -> BlockMode.MINDFUL
            else -> return null
        }
        val packages = packagesOf(blocklist, session)
        if (packages.isEmpty()) return null
        return Policy(mode, packages, endsAt, sessionId = sessionId)
    }

    private fun packagesOf(blocklist: Map<String, Any?>?, session: Map<String, Any?>): Set<String> {
        if (session["blocklistId"] == null) return emptySet()
        return (blocklist?.get("androidPackages") as? List<*>)?.filterIsInstance<String>()?.toSet().orEmpty()
    }

    private fun parseLock(raw: Any?): Pair<LockSpec, BlockScope>? {
        val map = raw as? Map<*, *> ?: return null
        val scope = when (map["scope"]) {
            "all" -> BlockScope.ALL
            "list" -> BlockScope.LIST
            else -> return null
        }
        val salt = map["salt"] as? String ?: return null
        val hash = map["hash"] as? String ?: return null
        val iterations = (map["iterations"] as? Number)?.toInt() ?: return null
        return LockSpec(salt, hash, iterations) to scope
    }
}
