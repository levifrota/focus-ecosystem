import { createFirebase } from '@focus/firebase';

const env = import.meta.env;

export const { auth, db } = createFirebase(
  {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  },
  {
    emulator:
      env.VITE_USE_EMULATOR === 'true'
        ? { firestoreHost: 'localhost', firestorePort: 8080, authUrl: 'http://localhost:9099' }
        : undefined,
  },
);
