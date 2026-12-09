package app.focus.blocker

import android.content.Context
import android.os.Build
import android.util.Log
import app.focus.policy.Policy
import app.focus.policy.SessionPolicyMapper
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration

/**
 * Follows the shared `activeSession` document natively, so a session started on another device
 * blocks this phone even while the app is closed.
 */
class SessionListener(
    private val context: Context,
    private val store: PolicyStore,
) {
    private var authListener: FirebaseAuth.AuthStateListener? = null
    private var sessionRegistration: ListenerRegistration? = null
    private var currentUid: String? = null
    private var reportedEnforcing: Boolean? = null

    /** Returns false when Firebase is not configured (no google-services.json), so the caller can report it. */
    fun start(): Boolean {
        if (FirebaseApp.getApps(context).isEmpty()) {
            Log.w(TAG, "Firebase is not configured; add google-services.json to enable live session sync")
            return false
        }
        val auth = FirebaseAuth.getInstance()
        val listener = FirebaseAuth.AuthStateListener { attach(it.currentUser?.uid) }
        authListener = listener
        auth.addAuthStateListener(listener)
        return true
    }

    fun stop() {
        authListener?.let { FirebaseAuth.getInstance().removeAuthStateListener(it) }
        authListener = null
        sessionRegistration?.remove()
        sessionRegistration = null
    }

    private fun attach(uid: String?) {
        sessionRegistration?.remove()
        sessionRegistration = null
        currentUid = uid
        reportedEnforcing = null
        if (uid == null) {
            publish(null)
            return
        }
        reportDevice(enforcing = false)

        val db = FirebaseFirestore.getInstance()
        sessionRegistration = db.document("users/$uid/runtime/activeSession").addSnapshotListener { snapshot, error ->
            if (error != null) {
                Log.w(TAG, "Session listener failed", error)
                return@addSnapshotListener
            }
            val session = snapshot?.data
            if (session == null) {
                publish(null)
                return@addSnapshotListener
            }
            resolve(db, uid, session)
        }
    }

    private fun resolve(db: FirebaseFirestore, uid: String, session: Map<String, Any?>) {
        val blocklistId = session["blocklistId"] as? String
        if (blocklistId == null) {
            publish(SessionPolicyMapper.fromSession(session, null, System.currentTimeMillis()))
            return
        }
        db.document("users/$uid/blocklists/$blocklistId").get()
            .addOnSuccessListener { blocklist ->
                publish(SessionPolicyMapper.fromSession(session, blocklist.data, System.currentTimeMillis()))
            }
            .addOnFailureListener { Log.w(TAG, "Could not load blocklist", it) }
    }

    private fun publish(policy: Policy?) {
        Log.i(TAG, "policy: ${policy?.mode} packages=${policy?.packages?.size ?: 0} endsAt=${policy?.endsAtMs}")
        store.save(policy)
        reportDevice(enforcing = policy != null)
    }

    /** Lets the other devices show "blocking on N devices"; only written when the state changes. */
    private fun reportDevice(enforcing: Boolean) {
        val uid = currentUid ?: return
        if (enforcing == reportedEnforcing) return
        reportedEnforcing = enforcing
        FirebaseFirestore.getInstance().document("users/$uid/devices/${store.deviceId}")
            .set(
                mapOf(
                    "type" to "android",
                    "name" to Build.MODEL.ifBlank { "Android" }.take(100),
                    "enforcing" to enforcing,
                    "lastSeenAt" to System.currentTimeMillis(),
                ),
            )
            .addOnFailureListener {
                reportedEnforcing = null
                Log.w(TAG, "Could not report device state", it)
            }
    }

    private companion object {
        const val TAG = "FocusBlocker"
    }
}
