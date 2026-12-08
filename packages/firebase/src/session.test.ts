import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  InvalidTransitionError,
  completePhase,
  pauseSession,
  startSession,
  stopSession,
  type StartInput,
  type TimerConfig,
} from '@focus/core';
import { doc, getDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { commitTransition, watchActiveSession } from './session';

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
const config: TimerConfig = {
  focusMs: 25 * MIN,
  shortBreakMs: 5 * MIN,
  longBreakMs: 15 * MIN,
  cyclesBeforeLongBreak: 4,
  deepWorkMs: 90 * MIN,
};
const start: StartInput = {
  sessionId: 's1',
  mode: 'pomodoro',
  deviceId: 'dev-a',
  config,
  blocklistId: null,
  blockMode: 'strict',
  taskId: null,
};
const ctx = { now: T0, timeZone: 'UTC' };

const startStep = (input: StartInput = start) => (cur: Parameters<typeof startSession>[0]) => ({
  next: startSession(cur, input, T0),
});

describe('commitTransition', () => {
  it('creates the session document on first start and returns the stored session', async () => {
    const result = await commitTransition(db, 'alice', 'dev-a', ctx, startStep());
    expect(result?.session).toMatchObject({ status: 'running', version: 1, sessionId: 's1' });
    expect(result?.session).not.toHaveProperty('serverUpdatedAt');
    const snap = await getDoc(doc(db, 'users/alice/runtime/activeSession'));
    expect(snap.data()).toMatchObject({ status: 'running', version: 1 });
  });

  it('increments the version on each transition', async () => {
    await commitTransition(db, 'alice', 'dev-a', ctx, startStep());
    const paused = await commitTransition(db, 'alice', 'dev-a', ctx, (cur) => ({
      next: pauseSession(cur, T0 + MIN),
    }));
    expect(paused?.session).toMatchObject({ status: 'paused', version: 2 });
  });

  it('writes history and daily stats when a focus phase completes', async () => {
    await commitTransition(db, 'alice', 'dev-a', ctx, startStep());
    const done = await commitTransition(db, 'alice', 'dev-a', ctx, (cur) =>
      completePhase(cur, T0 + 25 * MIN),
    );
    expect(done?.session.phase).toBe('shortBreak');
    expect(done?.record).toMatchObject({ completed: true, focusedMs: 25 * MIN });

    const history = await getDoc(doc(db, 'users/alice/sessions/s1_1'));
    expect(history.data()).toMatchObject({ completed: true, focusedMs: 25 * MIN });
    const stats = await getDoc(doc(db, 'users/alice/stats/2026-12-08'));
    expect(stats.data()).toEqual({ focusMs: 25 * MIN, sessions: 1 });
  });

  it('is a no-op when the step reports nothing to do, so racing finalizers are safe', async () => {
    await commitTransition(db, 'alice', 'dev-a', ctx, startStep());
    const result = await commitTransition(db, 'alice', 'dev-a', ctx, (cur) =>
      completePhase(cur, T0 + MIN),
    );
    expect(result).toBeNull();
  });

  it('records an aborted focus phase with its elapsed time and adds it to stats without counting a session', async () => {
    await commitTransition(db, 'alice', 'dev-a', ctx, startStep());
    const stopped = await commitTransition(db, 'alice', 'dev-a', ctx, (cur) =>
      stopSession(cur, T0 + 10 * MIN),
    );
    expect(stopped?.session.status).toBe('idle');
    const stats = await getDoc(doc(db, 'users/alice/stats/2026-12-08'));
    expect(stats.data()).toEqual({ focusMs: 10 * MIN, sessions: 0 });
  });

  it('lets only one of two concurrent starts win', async () => {
    const attempts = await Promise.allSettled([
      commitTransition(db, 'alice', 'dev-a', ctx, startStep({ ...start, sessionId: 'a' })),
      commitTransition(db, 'alice', 'dev-b', ctx, startStep({ ...start, sessionId: 'b' })),
    ]);
    const rejected = attempts.filter((a) => a.status === 'rejected');
    expect(attempts.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(InvalidTransitionError);
  });
});

describe('watchActiveSession', () => {
  it('emits an idle session when none exists, then follows changes', async () => {
    const seen: string[] = [];
    let resolveRunning!: () => void;
    const running = new Promise<void>((r) => (resolveRunning = r));
    const unsub = watchActiveSession(db, 'alice', 'dev-a', (s) => {
      seen.push(s.status);
      if (s.status === 'running') resolveRunning();
    });
    await commitTransition(db, 'alice', 'dev-a', ctx, startStep());
    await running;
    unsub();
    expect(seen[0]).toBe('idle');
    expect(seen).toContain('running');
  });
});
