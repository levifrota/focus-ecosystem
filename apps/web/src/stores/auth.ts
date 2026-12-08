import { defineStore } from 'pinia';
import { computed, shallowRef } from 'vue';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { nativeAuth } from '../native/nativeAuth';

export const useAuthStore = defineStore('auth', () => {
  const user = shallowRef<User | null>(null);
  const ready = shallowRef(false);
  const failed = shallowRef(false);

  onAuthStateChanged(auth, (next) => {
    user.value = next;
    ready.value = true;
  });

  const uid = computed(() => user.value?.uid ?? null);

  async function attempt(action: () => Promise<unknown>): Promise<boolean> {
    failed.value = false;
    try {
      await action();
      return true;
    } catch {
      failed.value = true;
      return false;
    }
  }

  return {
    user,
    uid,
    ready,
    failed,
    signIn: (email: string, password: string) =>
      attempt(async () => {
        await nativeAuth.signIn(email, password);
        await signInWithEmailAndPassword(auth, email, password);
      }),
    signUp: (email: string, password: string) =>
      attempt(async () => {
        await nativeAuth.signUp(email, password);
        await createUserWithEmailAndPassword(auth, email, password);
      }),
    signInWithGoogle: () =>
      attempt(async () => {
        const idToken = await nativeAuth.signInWithGoogle();
        if (idToken) await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
        else await signInWithPopup(auth, new GoogleAuthProvider());
      }),
    signOut: async () => {
      await nativeAuth.signOut().catch(() => {});
      await fbSignOut(auth);
    },
  };
});
