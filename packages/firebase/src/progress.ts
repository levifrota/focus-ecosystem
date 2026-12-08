import {
  dayKey,
  evaluateHabitTarget,
  type DayStats,
  type FocusRecord,
  type Habit,
  type Task,
} from '@focus/core';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';

/**
 * Propagates a finished focus phase to tasks and habits. Safe to call more than once for the
 * same record: habit logs are keyed by day and task counting only happens for completed phases.
 */
export async function applyFocusProgress(
  db: Firestore,
  uid: string,
  record: FocusRecord,
  timeZone: string,
): Promise<void> {
  const day = dayKey(record.endedAt, timeZone);
  await Promise.all([countTaskPomodoro(db, uid, record), completeHabits(db, uid, day)]);
}

async function countTaskPomodoro(db: Firestore, uid: string, record: FocusRecord): Promise<void> {
  if (!record.completed || !record.taskId) return;
  const ref = doc(db, `users/${uid}/tasks/${record.taskId}`);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const task = snap.data() as Task;
  await updateDoc(ref, {
    completedPomodoros: increment(1),
    status: task.status === 'done' ? 'done' : 'doing',
    updatedAt: Date.now(),
  });
}

async function completeHabits(db: Firestore, uid: string, day: string): Promise<void> {
  const [habits, statsSnap] = await Promise.all([
    getDocs(query(collection(db, `users/${uid}/habits`), where('archived', '==', false))),
    getDoc(doc(db, `users/${uid}/stats/${day}`)),
  ]);
  if (!statsSnap.exists()) return;
  const stats = statsSnap.data() as DayStats;

  await Promise.all(
    habits.docs.map((habit) => {
      const outcome = evaluateHabitTarget(habit.data() as Habit, stats);
      if (!outcome) return undefined;
      return setDoc(doc(db, `users/${uid}/habits/${habit.id}/logs/${day}`), {
        completed: true,
        source: 'auto',
        value: outcome.value,
      });
    }),
  );
}
