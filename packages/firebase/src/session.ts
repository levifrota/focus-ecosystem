import {
  createIdleSession,
  dayKey,
  type ActiveSession,
  type FocusRecord,
} from '@focus/core';
import {
  doc,
  getDocFromServer,
  increment,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  type DocumentData,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';

export const activeSessionPath = (uid: string) => `users/${uid}/runtime/activeSession`;

export function sessionFromData(data: DocumentData): ActiveSession {
  const { serverUpdatedAt: _server, ...session } = data;
  return session as ActiveSession;
}

export function sessionToData(session: ActiveSession): DocumentData {
  return { ...session, serverUpdatedAt: serverTimestamp() };
}

/** Emits the live session; a missing document is reported as idle so callers never handle null. */
export function watchActiveSession(
  db: Firestore,
  uid: string,
  deviceId: string,
  onChange: (session: ActiveSession) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, activeSessionPath(uid)),
    (snap) =>
      onChange(snap.exists() ? sessionFromData(snap.data()) : createIdleSession(deviceId, Date.now())),
    onError,
  );
}

export interface TransitionContext {
  now: number;
  /** IANA zone used to bucket stats into days. */
  timeZone: string;
}

export type TransitionStep = (
  current: ActiveSession,
) => { next: ActiveSession; record?: FocusRecord | null } | null;

const MAX_ATTEMPTS = 3;

const isRejected = (error: unknown) => (error as { code?: string })?.code === 'permission-denied';

/** True when the stored session is exactly the one a previous attempt tried to write. */
export const isSameWrite = (stored: ActiveSession, attempted: ActiveSession) =>
  stored.version === attempted.version &&
  stored.updatedAt === attempted.updatedAt &&
  stored.sessionId === attempted.sessionId;

/**
 * Applies a pure engine transition and persists history and daily stats in one atomic batch.
 * Concurrency is enforced by the security rules (the session version must grow by exactly one), so a
 * stale write is rejected and retried against fresh data. Transactions are avoided on purpose: they
 * need XMLHttpRequest, which does not exist in extension service workers.
 * Returns null when the step has nothing to do (e.g. another client already advanced the phase).
 */
export async function commitTransition(
  db: Firestore,
  uid: string,
  deviceId: string,
  ctx: TransitionContext,
  step: TransitionStep,
): Promise<{ session: ActiveSession; record: FocusRecord | null } | null> {
  const activeRef = doc(db, activeSessionPath(uid));

  let attempted: { next: ActiveSession; record: FocusRecord | null } | null = null;

  for (let attempt = 1; ; attempt++) {
    const snap = await getDocFromServer(activeRef);
    const current = snap.exists() ? sessionFromData(snap.data()) : createIdleSession(deviceId, ctx.now);
    // The SDK may resend a write after a stream restart: the first copy lands, the duplicate is rejected.
    if (attempted && snap.exists() && isSameWrite(current, attempted.next)) {
      return { session: attempted.next, record: attempted.record };
    }
    const result = step(current);
    if (!result) return null;

    const record = result.record && result.record.focusedMs > 0 ? result.record : null;
    const batch = writeBatch(db);
    if (record) {
      batch.set(doc(db, `users/${uid}/sessions/${record.sessionId}_${record.cycleIndex}`), record);
      batch.set(
        doc(db, `users/${uid}/stats/${dayKey(record.endedAt, ctx.timeZone)}`),
        { focusMs: increment(record.focusedMs), sessions: increment(record.completed ? 1 : 0) },
        { merge: true },
      );
    }
    batch.set(activeRef, sessionToData(result.next));
    attempted = { next: result.next, record };

    try {
      await batch.commit();
      return { session: result.next, record };
    } catch (error) {
      if (!isRejected(error) || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}
