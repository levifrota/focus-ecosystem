import { EMPTY_STANDING, type LockInfo, type StandingBlock } from '@focus/core';
import { doc, onSnapshot, setDoc, type DocumentData, type Firestore, type Unsubscribe } from 'firebase/firestore';

export const standingPath = (uid: string) => `users/${uid}/settings/standing`;

function fromData(data: DocumentData | undefined): StandingBlock {
  if (!data) return EMPTY_STANDING;
  return {
    domains: Array.isArray(data.domains) ? data.domains.filter((d): d is string => typeof d === 'string') : [],
    mode: data.mode === 'mindful' ? 'mindful' : 'strict',
    lock: (data.lock as LockInfo | null | undefined) ?? null,
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : 0,
  };
}

/** Emits the always-on website block; a missing document is an empty block so callers never handle null. */
export function watchStanding(
  db: Firestore,
  uid: string,
  onChange: (standing: StandingBlock) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(doc(db, standingPath(uid)), (snap) => onChange(fromData(snap.data())), onError);
}

export function saveStanding(db: Firestore, uid: string, standing: StandingBlock): Promise<void> {
  const { domains, mode, lock, updatedAt } = standing;
  return setDoc(doc(db, standingPath(uid)), { domains, mode, lock, updatedAt });
}
