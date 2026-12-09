import { onScopeDispose, shallowRef, watch } from 'vue';
import { doc, onSnapshot } from 'firebase/firestore';
import { dayKey, type DayStats } from '@focus/core';
import { db } from '../lib/firebase';
import { timeZone } from '../lib/device';
import { useAuthStore } from '../stores/auth';

/** Live focus time and completed sessions for today in the user's time zone. */
export function useTodayStats() {
  const auth = useAuthStore();
  const stats = shallowRef<DayStats>({ focusMs: 0, sessions: 0 });
  let stop: (() => void) | undefined;

  watch(
    () => auth.uid,
    (uid) => {
      stop?.();
      stop = undefined;
      stats.value = { focusMs: 0, sessions: 0 };
      if (!uid) return;
      const today = dayKey(Date.now(), timeZone());
      stop = onSnapshot(
        doc(db, `users/${uid}/stats/${today}`),
        (snap) => {
          const data = snap.data() as Partial<DayStats> | undefined;
          stats.value = { focusMs: data?.focusMs ?? 0, sessions: data?.sessions ?? 0 };
        },
        () => {},
      );
    },
    { immediate: true },
  );
  onScopeDispose(() => stop?.());

  return stats;
}
