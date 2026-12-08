import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

export interface FirebaseInitOptions {
  /** IndexedDB persistence with multi-tab support; disable where IndexedDB is unreliable (e.g. tests). */
  persistence?: 'multi-tab' | 'memory';
  emulator?: { firestoreHost: string; firestorePort: number; authUrl: string };
}

export function createFirebase(
  config: FirebaseOptions,
  options: FirebaseInitOptions = {},
): FirebaseServices {
  const app = initializeApp(config);
  const db = initializeFirestore(app, {
    localCache:
      options.persistence === 'memory'
        ? memoryLocalCache()
        : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const auth = getAuth(app);

  if (options.emulator) {
    connectFirestoreEmulator(db, options.emulator.firestoreHost, options.emulator.firestorePort);
    connectAuthEmulator(auth, options.emulator.authUrl, { disableWarnings: true });
  }
  return { app, auth, db };
}
