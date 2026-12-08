import { doc, onSnapshot, setDoc, type Firestore, type Unsubscribe } from 'firebase/firestore';

export interface ProfileSettings {
  theme?: string;
  fontScale?: string;
  announceEveryMin?: number;
}

export interface Profile {
  locale: string;
  timezone?: string;
  settings: ProfileSettings;
}

export function watchProfile(
  db: Firestore,
  uid: string,
  onChange: (profile: Profile | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, `users/${uid}`),
    (snap) => onChange(snap.exists() ? (snap.data() as Profile) : null),
    onError,
  );
}

/** Merges into the existing profile so settings written by other devices are preserved. */
export function saveProfile(
  db: Firestore,
  uid: string,
  profile: { locale: string; timeZone: string; settings: ProfileSettings },
): Promise<void> {
  return setDoc(
    doc(db, `users/${uid}`),
    { locale: profile.locale, timezone: profile.timeZone, settings: profile.settings },
    { merge: true },
  );
}

export interface DeviceInfo {
  id: string;
  type: 'web' | 'extension' | 'android';
  name: string;
  enforcing: boolean;
}

export function registerDevice(db: Firestore, uid: string, device: DeviceInfo): Promise<void> {
  return setDoc(doc(db, `users/${uid}/devices/${device.id}`), {
    type: device.type,
    name: device.name.slice(0, 100),
    enforcing: device.enforcing,
    lastSeenAt: Date.now(),
  });
}
