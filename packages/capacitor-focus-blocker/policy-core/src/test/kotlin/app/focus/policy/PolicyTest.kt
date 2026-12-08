package app.focus.policy

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertIs
import kotlin.test.assertNull

class PolicyEngineTest {
    private val now = 1_000_000L
    private val ends = now + 25 * 60_000
    private val engine = PolicyEngine(ignoredPackages = setOf("app.focus.mobile", "com.android.settings"))

    private fun policy(mode: BlockMode = BlockMode.STRICT, vararg packages: String = arrayOf("com.social.app")) =
        Policy(mode, packages.toSet(), endsAtMs = ends)

    @Test
    fun allowsEverythingWithoutAPolicy() {
        assertEquals(Decision.Allow, engine.decide("com.social.app", null, now, emptyMap()))
    }

    @Test
    fun blocksListedAppsInStrictMode() {
        assertEquals(Decision.Block, engine.decide("com.social.app", policy(), now, emptyMap()))
    }

    @Test
    fun allowsUnlistedApps() {
        assertEquals(Decision.Allow, engine.decide("com.other.app", policy(), now, emptyMap()))
    }

    @Test
    fun neverBlocksIgnoredPackagesEvenWhenListed() {
        val listed = policy(BlockMode.STRICT, "app.focus.mobile", "com.android.settings")
        assertEquals(Decision.Allow, engine.decide("app.focus.mobile", listed, now, emptyMap()))
        assertEquals(Decision.Allow, engine.decide("com.android.settings", listed, now, emptyMap()))
    }

    @Test
    fun stopsBlockingExactlyWhenThePhaseEnds() {
        assertEquals(Decision.Block, engine.decide("com.social.app", policy(), ends - 1, emptyMap()))
        assertEquals(Decision.Allow, engine.decide("com.social.app", policy(), ends, emptyMap()))
    }

    @Test
    fun asksForAMindfulPauseInMindfulMode() {
        val decision = engine.decide("com.social.app", policy(BlockMode.MINDFUL).copy(mindfulDelaySec = 7), now, emptyMap())
        assertEquals(Decision.Mindful(delaySec = 7), decision)
    }

    @Test
    fun letsAMindfulAppThroughWhileItsAllowanceIsActive() {
        val allowances = mapOf("com.social.app" to now + 1)
        assertEquals(Decision.Allow, engine.decide("com.social.app", policy(BlockMode.MINDFUL), now, allowances))
        assertIs<Decision.Mindful>(engine.decide("com.social.app", policy(BlockMode.MINDFUL), now + 1, allowances))
    }

    @Test
    fun ignoresAllowancesInStrictMode() {
        val allowances = mapOf("com.social.app" to now + 60_000)
        assertEquals(Decision.Block, engine.decide("com.social.app", policy(BlockMode.STRICT), now, allowances))
    }
}

class GrantTest {
    private val now = 1_000_000L
    private val engine = PolicyEngine(emptySet())

    @Test
    fun grantsAGraceWindowForListedMindfulApps() {
        val policy = Policy(BlockMode.MINDFUL, setOf("a"), endsAtMs = now + 60 * 60_000, graceMs = 5 * 60_000)
        assertEquals(mapOf("a" to now + 5 * 60_000), engine.grant("a", policy, now, emptyMap()))
    }

    @Test
    fun neverOutlastsThePhase() {
        val policy = Policy(BlockMode.MINDFUL, setOf("a"), endsAtMs = now + 60_000, graceMs = 5 * 60_000)
        assertEquals(mapOf("a" to now + 60_000), engine.grant("a", policy, now, emptyMap()))
    }

    @Test
    fun dropsExpiredAllowancesWhileGranting() {
        val policy = Policy(BlockMode.MINDFUL, setOf("a", "b"), endsAtMs = now + 60 * 60_000, graceMs = 60_000)
        val result = engine.grant("b", policy, now, mapOf("a" to now - 1, "keep" to now + 10))
        assertEquals(mapOf("b" to now + 60_000, "keep" to now + 10), result)
    }

    @Test
    fun refusesStrictModeAndUnlistedApps() {
        val strict = Policy(BlockMode.STRICT, setOf("a"), endsAtMs = now + 60_000)
        assertEquals(emptyMap(), engine.grant("a", strict, now, emptyMap()))
        val mindful = Policy(BlockMode.MINDFUL, setOf("a"), endsAtMs = now + 60_000)
        assertEquals(emptyMap(), engine.grant("zzz", mindful, now, emptyMap()))
    }
}

class SessionPolicyMapperTest {
    private val now = 1_000_000L

    private fun session(vararg overrides: Pair<String, Any?>): Map<String, Any?> =
        mapOf<String, Any?>(
            "status" to "running",
            "phase" to "focus",
            "blockMode" to "strict",
            "blocklistId" to "bl1",
            "phaseEndsAt" to now + 60_000,
        ) + overrides

    private val blocklist = mapOf<String, Any?>("androidPackages" to listOf("com.social.app", "com.video.app"))

    @Test
    fun buildsAPolicyFromARunningFocusPhase() {
        val policy = SessionPolicyMapper.fromSession(session(), blocklist, now)
        assertEquals(Policy(BlockMode.STRICT, setOf("com.social.app", "com.video.app"), now + 60_000), policy)
    }

    @Test
    fun mapsMindfulMode() {
        assertEquals(BlockMode.MINDFUL, SessionPolicyMapper.fromSession(session("blockMode" to "mindful"), blocklist, now)?.mode)
    }

    @Test
    fun acceptsAnyNumericTypeFromFirestore() {
        assertEquals(now + 60_000, SessionPolicyMapper.fromSession(session("phaseEndsAt" to (now + 60_000).toDouble()), blocklist, now)?.endsAtMs)
        assertEquals(2_000_000L, SessionPolicyMapper.fromSession(session("phaseEndsAt" to 2_000_000), blocklist, now)?.endsAtMs)
    }

    @Test
    fun hasNoPolicyWhenNothingShouldBeBlocked() {
        assertNull(SessionPolicyMapper.fromSession(session("status" to "paused"), blocklist, now))
        assertNull(SessionPolicyMapper.fromSession(session("status" to "idle"), blocklist, now))
        assertNull(SessionPolicyMapper.fromSession(session("phase" to "shortBreak"), blocklist, now))
        assertNull(SessionPolicyMapper.fromSession(session("blockMode" to "off"), blocklist, now))
        assertNull(SessionPolicyMapper.fromSession(session("phaseEndsAt" to now), blocklist, now))
        assertNull(SessionPolicyMapper.fromSession(session("phaseEndsAt" to null), blocklist, now))
        assertNull(SessionPolicyMapper.fromSession(session("blockMode" to "weird"), blocklist, now))
    }

    @Test
    fun hasNoPolicyWithoutAnAndroidBlocklist() {
        assertNull(SessionPolicyMapper.fromSession(session(), null, now))
        assertNull(SessionPolicyMapper.fromSession(session(), mapOf("androidPackages" to emptyList<String>()), now))
        assertNull(SessionPolicyMapper.fromSession(session(), mapOf<String, Any?>(), now))
        assertNull(SessionPolicyMapper.fromSession(session("blocklistId" to null), blocklist, now))
    }

    @Test
    fun ignoresNonStringPackageEntries() {
        val policy = SessionPolicyMapper.fromSession(session(), mapOf("androidPackages" to listOf("a", 5, null, "b")), now)
        assertEquals(setOf("a", "b"), policy?.packages)
    }
}
