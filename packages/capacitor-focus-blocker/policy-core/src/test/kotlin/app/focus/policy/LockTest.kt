package app.focus.policy

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class LockScopeAllTest {
    private val now = 1_000_000L
    private val ends = now + 25 * 60_000
    private val engine = PolicyEngine(ignoredPackages = setOf("app.focus.mobile", "com.android.settings"))
    private val lockAll = Policy(BlockMode.STRICT, emptySet(), ends, scope = BlockScope.ALL)

    @Test
    fun blocksEveryAppExceptAllowedAndIgnoredOnes() {
        val allowed = setOf("com.phone")
        assertEquals(Decision.Block, engine.decide("com.social.app", lockAll, now, emptyMap(), allowed = allowed))
        assertEquals(Decision.Allow, engine.decide("com.phone", lockAll, now, emptyMap(), allowed = allowed))
        assertEquals(Decision.Allow, engine.decide("com.android.settings", lockAll, now, emptyMap(), allowed = allowed))
        assertEquals(Decision.Allow, engine.decide("app.focus.mobile", lockAll, now, emptyMap(), allowed = allowed))
    }

    @Test
    fun neverGrantsMindfulAllowancesToALockedPhone() {
        val allowances = mapOf("com.social.app" to now + 60_000)
        assertEquals(Decision.Block, engine.decide("com.social.app", lockAll, now, allowances))
    }

    @Test
    fun releasesTheWholePhoneWhenThePhaseEnds() {
        assertEquals(Decision.Block, engine.decide("com.social.app", lockAll, ends - 1, emptyMap()))
        assertEquals(Decision.Allow, engine.decide("com.social.app", lockAll, ends, emptyMap()))
    }
}

class StandingPauseTest {
    private val now = 1_000_000L
    private val engine = PolicyEngine(ignoredPackages = setOf("app.focus.mobile", "com.android.settings"))
    private val standing = setOf("com.social.app", "app.focus.mobile")

    @Test
    fun pausesAStandingAppWithoutAnySession() {
        assertEquals(Decision.Mindful(10), engine.decide("com.social.app", null, now, emptyMap(), standing = standing))
    }

    @Test
    fun leavesOtherAppsAndIgnoredPackagesAlone() {
        assertEquals(Decision.Allow, engine.decide("com.other.app", null, now, emptyMap(), standing = standing))
        assertEquals(Decision.Allow, engine.decide("app.focus.mobile", null, now, emptyMap(), standing = standing))
    }

    @Test
    fun letsTheAppThroughWhileItsAllowanceLasts() {
        val allowances = mapOf("com.social.app" to now + 1)
        assertEquals(Decision.Allow, engine.decide("com.social.app", null, now, allowances, standing = standing))
        assertIs<Decision.Mindful>(engine.decide("com.social.app", null, now + 1, allowances, standing = standing))
    }

    @Test
    fun grantsAGraceWindowOnlyForStandingApps() {
        assertEquals(
            mapOf("com.social.app" to now + 60_000),
            engine.grantStanding("com.social.app", standing, now, emptyMap(), graceMs = 60_000),
        )
        assertEquals(emptyMap(), engine.grantStanding("com.other.app", standing, now, emptyMap(), graceMs = 60_000))
    }

    @Test
    fun aSessionBlockWinsOverTheStandingPause() {
        val strict = Policy(BlockMode.STRICT, setOf("com.social.app"), now + 60_000)
        assertEquals(Decision.Block, engine.decide("com.social.app", strict, now, emptyMap(), standing = standing))
    }

    @Test
    fun usesTheSessionsMindfulDelayWhenOneIsRunning() {
        val other = Policy(BlockMode.STRICT, setOf("com.video.app"), now + 60_000, mindfulDelaySec = 20)
        assertEquals(Decision.Mindful(20), engine.decide("com.social.app", other, now, emptyMap(), standing = standing))
    }
}

class LockPasswordTest {
    private val salt = "AAECAwQFBgcICQoLDA0ODw=="

    @Test
    fun verifiesTheVectorsProducedByTheWebClient() {
        val focus = LockSpec(salt, "TllWe/+q+zA5/RXmBZgV3R7s4RNDSujPWinuRwWBm/A=", 1000)
        assertTrue(LockPassword.verify(focus, "focus"))
        assertFalse(LockPassword.verify(focus, "Focus"))
        assertFalse(LockPassword.verify(focus, ""))

        val unicode = LockSpec(salt, "XT+Csr8GNyHlQq2AYgqlmGRFCFJFqHTk7D033YX8Kl0=", 1000)
        assertTrue(LockPassword.verify(unicode, "sénha ✓"))
    }

    @Test
    fun rejectsMalformedLocksInsteadOfThrowing() {
        assertFalse(LockPassword.verify(LockSpec("not base64!!", "x", 1000), "focus"))
        assertFalse(LockPassword.verify(LockSpec(salt, "TllWe/+q", 1000), "focus"))
    }
}

class LockMapperTest {
    private val now = 1_000_000L

    private fun session(lock: Map<String, Any?>?, vararg overrides: Pair<String, Any?>): Map<String, Any?> =
        mapOf<String, Any?>(
            "status" to "running",
            "phase" to "focus",
            "sessionId" to "s1",
            "blockMode" to "strict",
            "blocklistId" to null,
            "phaseEndsAt" to now + 60_000,
            "lock" to lock,
        ) + overrides

    private fun lock(scope: String) =
        mapOf<String, Any?>("scope" to scope, "salt" to "c2FsdA==", "hash" to "aGFzaA==", "iterations" to 100000L)

    @Test
    fun anAllScopeLockNeedsNoBlocklist() {
        val policy = SessionPolicyMapper.fromSession(session(lock("all")), null, now)
        assertNotNull(policy)
        assertEquals(BlockScope.ALL, policy.scope)
        assertEquals("s1", policy.sessionId)
        assertEquals(LockSpec("c2FsdA==", "aGFzaA==", 100000), policy.lock)
    }

    @Test
    fun aListScopeLockStillNeedsItsBlocklist() {
        assertNull(SessionPolicyMapper.fromSession(session(lock("list")), null, now))
        val policy = SessionPolicyMapper.fromSession(
            session(lock("list"), "blocklistId" to "bl1"),
            mapOf("androidPackages" to listOf("a")),
            now,
        )
        assertEquals(BlockScope.LIST, policy?.scope)
        assertEquals(setOf("a"), policy?.packages)
    }

    @Test
    fun aLockAlwaysBlocksStrictlyEvenIfTheModeSaysOtherwise() {
        val policy = SessionPolicyMapper.fromSession(session(lock("all"), "blockMode" to "mindful"), null, now)
        assertEquals(BlockMode.STRICT, policy?.mode)
    }

    @Test
    fun ignoresAMalformedLockAndSessionsWithoutOne() {
        assertNull(SessionPolicyMapper.fromSession(session(mapOf("scope" to "all")), null, now))
        assertNull(SessionPolicyMapper.fromSession(session(null), null, now))
    }

    @Test
    fun blocksNothingOutsideAFocusPhaseEvenWithALock() {
        assertNull(SessionPolicyMapper.fromSession(session(lock("all"), "phase" to "shortBreak"), null, now))
        assertNull(SessionPolicyMapper.fromSession(session(lock("all"), "status" to "paused"), null, now))
    }
}
