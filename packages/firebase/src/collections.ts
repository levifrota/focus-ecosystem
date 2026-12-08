import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type DocumentData,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';

export type WithId<T> = T & { id: string };

export function watchCollection<T>(
  db: Firestore,
  uid: string,
  name: string,
  orderField: string,
  onChange: (items: WithId<T>[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(collection(db, `users/${uid}/${name}`), orderBy(orderField));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }))),
    onError,
  );
}

/** `path` is relative to the user, e.g. `tasks/abc` or `habits/abc/logs/2026-12-08`. */
export const saveItem = (db: Firestore, uid: string, path: string, data: DocumentData) =>
  setDoc(doc(db, `users/${uid}/${path}`), data);

export const removeItem = (db: Firestore, uid: string, path: string) =>
  deleteDoc(doc(db, `users/${uid}/${path}`));
