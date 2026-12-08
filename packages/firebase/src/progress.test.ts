import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { createTask, type FocusRecord, type Habit } from '@focus/core';
import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { removeItem, saveItem, watchCollection } from './collections';
import { applyFocusProgress } from './progress';

let env: RulesTestEnvironment;
let db: Firestore;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-focus',
    firestore: {
      rules: readFileSync(new URL('../../../infra/firebase/firestore.rules', import.meta.url), 'utf8'),
    },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  db = env.authenticatedContext('alice').firestore() as unknown as Firestore;
});

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 8, 12, 0);

const habit = (over: Partial<Habit> = {}): Habit => ({
  name: 'Deep work',
  schedule: [],
  target: { type: 'focusMinutes', value: 25 },
  archived: false,
  createdAt: T0,
  ...over,
});

const record = (over: Partial<FocusRecord> = {}): FocusRecord => ({
  sessionId: 's1',
  mode: 'pomodoro',
  phase: 'focus',
  cycleIndex: 1,
  completed: true,
  focusedMs: 25 * MIN,
  startedAt: T0 - 25 * MIN,
  endedAt: T0,
  taskId: null,
  blocklistId: null,
  ...over,
});

describe('collections', () => {
  it('delivers items with their ids in query order and follows changes', async () => {
    await saveItem(db, 'alice', 'tasks/b', createTask({ title: 'second', estimatePomodoros: 1 }, T0 + 1));
    await saveItem(db, 'alice', 'tasks/a', createTask({ title: 'first', estimatePomodoros: 1 }, T0));

    const seen: string[][] = [];
    let done!: () => void;
    const finished = new Promise<void>((r) => (done = r));
    const unsub = watchCollection<{ title: string }>(db, 'alice', 'tasks', 'order', (items) => {
      seen.push(items.map((i) => `${i.id}:${i.title}`));
      if (items.length === 1) done();
    });

    await removeItem(db, 'alice', 'tasks/b');
    await finished;
    unsub();
    expect(seen[0]).toEqual(['a:first', 'b:second']);
    expect(seen.at(-1)).toEqual(['a:first']);
  });
});

describe('applyFocusProgress', () => {
  it('counts a completed pomodoro on the linked task and moves it to doing', async () => {
    await saveItem(db, 'alice', 'tasks/t1', createTask({ title: 'Write', estimatePomodoros: 2 }, T0));
    await applyFocusProgress(db, 'alice', record({ taskId: 't1' }), 'UTC');
    const task = (await getDoc(doc(db, 'users/alice/tasks/t1'))).data();
    expect(task).toMatchObject({ completedPomodoros: 1, status: 'doing' });
  });

  it('ignores aborted phases for task counts and missing tasks', async () => {
    await saveItem(db, 'alice', 'tasks/t1', createTask({ title: 'Write', estimatePomodoros: 2 }, T0));
    await applyFocusProgress(db, 'alice', record({ taskId: 't1', completed: false }), 'UTC');
    await applyFocusProgress(db, 'alice', record({ taskId: 'gone' }), 'UTC');
    expect((await getDoc(doc(db, 'users/alice/tasks/t1'))).data()?.completedPomodoros).toBe(0);
  });

  it("auto-completes habits whose daily goal is met by today's stats", async () => {
    await setDoc(doc(db, 'users/alice/stats/2026-12-08'), { focusMs: 30 * MIN, sessions: 1 });
    await saveItem(db, 'alice', 'habits/focus', habit());
    await saveItem(db, 'alice', 'habits/manual', habit({ target: { type: 'manual', value: 0 } }));
    await saveItem(db, 'alice', 'habits/big', habit({ target: { type: 'focusMinutes', value: 120 } }));
    await saveItem(db, 'alice', 'habits/old', habit({ archived: true }));

    await applyFocusProgress(db, 'alice', record(), 'UTC');
    await applyFocusProgress(db, 'alice', record(), 'UTC');

    const log = (id: string) => getDoc(doc(db, `users/alice/habits/${id}/logs/2026-12-08`));
    expect((await log('focus')).data()).toEqual({ completed: true, source: 'auto', value: 30 });
    expect((await log('manual')).exists()).toBe(false);
    expect((await log('big')).exists()).toBe(false);
    expect((await log('old')).exists()).toBe(false);
  });
});
