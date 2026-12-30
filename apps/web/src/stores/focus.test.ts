import { createPinia, setActivePinia } from 'pinia';
import { InvalidTransitionError, createIdleSession, type ActiveSession } from '@focus/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const auth = await vi.hoisted(async () => {
  const { shallowRef } = await import('vue');
  return { uid: shallowRef<string | null>('alice') };
});
vi.mock('./auth', () => ({
  useAuthStore: () => ({
    get uid() {
      return auth.uid.value;
    },
  }),
}));

type Step = (cur: ActiveSession) => { next: ActiveSession; record?: unknown } | null;
const gateway = vi.hoisted(() => ({
  current: null as ActiveSession | null,
  watchers: new Set<(s: ActiveSession) => void>(),
  failWith: null as Error | null,
  watchCalls: 0,
  applyProgress: vi.fn(),
}));

vi.mock('../lib/focusGateway', () => ({
  watchSession: (_uid: string, deviceId: string, cb: (s: ActiveSession) => void) => {
    gateway.watchCalls++;
    gateway.watchers.add(cb);
    cb(gateway.current ?? createIdleSessionLike(deviceId));
    return () => gateway.watchers.delete(cb);
  },
  commit: async (_uid: string, deviceId: string, now: number, step: Step) => {
    if (gateway.failWith) throw gateway.failWith;
    const cur = gateway.current ?? createIdleSessionLike(deviceId, now);
    const result = step(cur);
    if (!result) return null;
    gateway.current = result.next;
    gateway.watchers.forEach((w) => w(result.next));
    return { session: result.next, record: result.record ?? null };
  },
  applyProgress: gateway.applyProgress,
}));

function createIdleSessionLike(deviceId: string, now = Date.now()) {
  return createIdleSession(deviceId, now);
}

import { useFocusStore } from './focus';

const MIN = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-08T12:00:00Z'));
  localStorage.clear();
  gateway.current = null;
  gateway.watchers.clear();
  gateway.failWith = null;
  gateway.watchCalls = 0;
  gateway.applyProgress.mockReset().mockResolvedValue(undefined);
  auth.uid.value = 'alice';
  setActivePinia(createPinia());
});
afterEach(() => vi.useRealTimers());

describe('lock', () => {
  it('stores the lock on the session so every client can ask for the password', async () => {
    const store = useFocusStore();
    const lock = { scope: 'all' as const, salt: 'c2FsdA==', hash: 'aGFzaA==', iterations: 100000 };
    await store.start('pomodoro', null, lock);
    expect(store.session.lock).toEqual(lock);
  });

  it('starts without a lock by default', async () => {
    const store = useFocusStore();
    await store.start('pomodoro');
    expect(store.session.lock).toBeNull();
  });
});

describe('focus store', () => {
  it('starts a session and reflects it, including whether blocking is active', async () => {
    const store = useFocusStore();
    store.blockMode = 'strict';
    await store.start('pomodoro');
    expect(store.session).toMatchObject({ status: 'running', phase: 'focus', blockMode: 'strict' });
    expect(store.remainingMs).toBe(25 * MIN);
    expect(store.blocking).toBe(true);
  });

  it('uses a one-session duration without changing the saved timer settings', async () => {
    const store = useFocusStore();
    const config = { ...store.timerConfig, deepWorkMs: 40 * MIN };
    await store.start('deepWork', null, null, config);
    expect(store.session.plannedPhaseMs).toBe(40 * MIN);
    expect(store.session.config.deepWorkMs).toBe(40 * MIN);
    expect(store.timerConfig.deepWorkMs).not.toBe(40 * MIN);
  });

  it('pauses, resumes and stops', async () => {
    const store = useFocusStore();
    await store.start('pomodoro');
    await vi.advanceTimersByTimeAsync(5 * MIN);
    await store.pause();
    expect(store.session.status).toBe('paused');
    expect(store.remainingMs).toBe(20 * MIN);
    expect(store.blocking).toBe(false);
    await store.resume();
    expect(store.session.status).toBe('running');
    await store.stop();
    expect(store.session.status).toBe('idle');
  });

  it('counts down using the ticking clock', async () => {
    const store = useFocusStore();
    await store.start('pomodoro');
    await vi.advanceTimersByTimeAsync(3_000);
    expect(store.remainingMs).toBe(25 * MIN - 3_000);
  });

  it('finalizes the focus phase when it expires and moves to the break', async () => {
    const store = useFocusStore();
    await store.start('pomodoro');
    await vi.advanceTimersByTimeAsync(25 * MIN + 100);
    expect(store.session).toMatchObject({ phase: 'shortBreak', status: 'running' });
    expect(store.blocking).toBe(false);
  });

  it('propagates finished focus phases to tasks and habits', async () => {
    const store = useFocusStore();
    await store.start('pomodoro', 'task-1');
    await vi.advanceTimersByTimeAsync(25 * MIN + 100);
    expect(gateway.applyProgress).toHaveBeenCalledWith(
      'alice',
      expect.objectContaining({ completed: true, taskId: 'task-1', focusedMs: 25 * MIN }),
    );
  });

  it('maps a lost race to a conflict error and other failures by their cause', async () => {
    const store = useFocusStore();
    gateway.failWith = new InvalidTransitionError('start', 'running');
    await store.start('pomodoro');
    expect(store.error).toBe('conflict');
    gateway.failWith = Object.assign(new Error('unavailable'), { code: 'unavailable' });
    await store.start('pomodoro');
    expect(store.error).toBe('offline');
    gateway.failWith = Object.assign(new Error('denied'), { code: 'permission-denied' });
    await store.start('pomodoro');
    expect(store.error).toBe('denied');
    gateway.failWith = null;
    await store.start('pomodoro');
    expect(store.error).toBeNull();
  });

  it('does not subscribe while signed out and goes idle on sign-out', async () => {
    auth.uid.value = null;
    const store = useFocusStore();
    expect(gateway.watchCalls).toBe(0);
    expect(store.session.status).toBe('idle');
  });
});
