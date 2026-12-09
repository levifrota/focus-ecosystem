import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { isNative } from './platform';

/**
 * The Android blocker listens to the shared session with the native Firebase SDK, which keeps its own
 * login. Signing in on both sides here means a session started elsewhere can block this phone.
 */
export const nativeAuth = {
  async signIn(email: string, password: string): Promise<void> {
    if (isNative()) await FirebaseAuthentication.signInWithEmailAndPassword({ email, password });
  },
  /** Returns the Google ID token for the web SDK, or null outside the Android app. */
  async signInWithGoogle(): Promise<string | null> {
    if (!isNative()) return null;
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) throw Object.assign(new Error('Google returned no ID token'), { code: 'no-id-token' });
    return idToken;
  },
  async signOut(): Promise<void> {
    if (isNative()) await FirebaseAuthentication.signOut();
  },
};
