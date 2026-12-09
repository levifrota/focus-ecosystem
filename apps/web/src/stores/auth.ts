import { defineStore } from 'pinia';
import { computed, shallowRef } from 'vue';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { authErrorKey, isAuthCancelled } from '../lib/authErrors';
import { nativeAuth } from '../native/nativeAuth';

export const useAuthStore = defineStore('auth', () => {
  const user = shallowRef<User | null>(null);
  const ready = shallowRef(false);
  const failed = shallowRef(false);
  const errorKey = shallowRef('auth.error');

  onAuthStateChanged(auth, (next) => {
    user.value = next;
    ready.value = true;
  });

  const uid = computed(() => user.value?.uid ?? null);

  // The web session is what the app needs; the native one only powers live blocking, so it must not block sign-in.
  async function mirrorOnNative(email: string, password: string): Promise<void> {
    try {
      await nativeAuth.signIn(email, password);
    } catch (cause) {
      console.warn('[focus] native sign-in failed', cause);
    }
  }
  async function attempt(action: () => Promise<unknown>, fallbackKey = 'auth.error'): Promise<boolean> {
    failed.value = false;
    try {
      await action();
      return true;
    } catch (cause) {
      const code = (cause as { code?: string } | null)?.code;
      if (isAuthCancelled(code)) return false;
      console.error('[focus] authentication failed', cause);
      errorKey.value = authErrorKey(code, fallbackKey);
      failed.value = true;
      return false;
    }
  }

  return {
    user,
    uid,
    ready,
    failed,
    errorKey,
    signIn: (email: string, password: string) =>
      attempt(async () => {
        await signInWithEmailAndPassword(auth, email, password);
        await mirrorOnNative(email, password);
      }),
    signUp: (email: string, password: string) =>
      attempt(async () => {
        await createUserWithEmailAndPassword(auth, email, password);
        await mirrorOnNative(email, password);
      }),
    signInWithGoogle: () =>
      attempt(async () => {
        const idToken = await nativeAuth.signInWithGoogle();
        if (idToken) await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
        else await signInWithPopup(auth, new GoogleAuthProvider());
      }, 'auth.errors.google'),
    resetPassword: (email: string) =>
      attempt(async () => {
        try {
          await sendPasswordResetEmail(auth, email);
        } catch (cause) {
          // Do not reveal which emails have an account.
          if ((cause as { code?: string } | null)?.code !== 'auth/user-not-found') throw cause;
        }
      }),
    clearError: () => {
      failed.value = false;
    },
    signOut: async () => {
      await nativeAuth.signOut().catch(() => {});
      await fbSignOut(auth);
    },
  };
});
