import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-focus',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const alice = () => env.authenticatedContext('alice').firestore();
const bob = () => env.authenticatedContext('bob').firestore();
const anon = () => env.unauthenticatedContext().firestore();

const MIN = 60_000;
const NOW = Date.now();

const config = {
  focusMs: 25 * MIN,
  shortBreakMs: 5 * MIN,
  longBreakMs: 15 * MIN,
  cyclesBeforeLongBreak: 4,
  deepWorkMs: 90 * MIN,
};

const session = (over: Record<string, unknown> = {}) => ({
  status: 'running',
  sessionId: 's1',
  mode: 'pomodoro',
  phase: 'focus',
  cycleIndex: 1,
  cyclesPlanned: 4,
  startedAt: NOW,
  phaseStartedAt: NOW,
  phaseEndsAt: NOW + 25 * MIN,
  plannedPhaseMs: 25 * MIN,
  remainingMsAtPause: null,
  config,
  blocklistId: null,
  blockMode: 'strict',
  taskId: null,
  originDeviceId: 'dev-a',
  version: 1,
  updatedAt: NOW,
  serverUpdatedAt: serverTimestamp(),
  ...over,
});

const activeRef = (db: ReturnType<typeof alice>, uid = 'alice') =>
  doc(db, `users/${uid}/runtime/activeSession`);

describe('ownership', () => {
  it('denies unauthenticated access', async () => {
    await assertFails(getDoc(doc(anon(), 'users/alice')));
    await assertFails(setDoc(activeRef(anon()), session()));
  });

  it("denies access to another user's data", async () => {
    await assertFails(getDoc(doc(bob(), 'users/alice')));
    await assertFails(setDoc(activeRef(bob(), 'alice'), session()));
  });

  it('denies unknown collections', async () => {
    await assertFails(setDoc(doc(alice(), 'users/alice/secrets/x'), { a: 1 }));
  });
});

describe('profile', () => {
  it('accepts a valid profile', async () => {
    await assertSucceeds(
      setDoc(doc(alice(), 'users/alice'), {
        locale: 'pt-BR',
        timezone: 'America/Sao_Paulo',
        settings: { theme: 'high-contrast', fontScale: 'large', announceEveryMin: 5 },
      }),
    );
  });

  it('rejects unsupported values', async () => {
    await assertFails(setDoc(doc(alice(), 'users/alice'), { locale: 'xx', settings: {} }));
    await assertFails(
      setDoc(doc(alice(), 'users/alice'), {
        locale: 'en',
        settings: { theme: 'neon' },
      }),
    );
  });
});

describe('standing block', () => {
  const standing = (over: Record<string, unknown> = {}) => ({ domains: ['reddit.com'], mode: 'strict', lock: null, updatedAt: NOW, ...over });
  const ref = (db: ReturnType<typeof alice>, uid = 'alice') => doc(db, `users/${uid}/settings/standing`);

  it('lets the owner save and read it, and nobody else', async () => {
    await assertSucceeds(setDoc(ref(alice()), standing()));
    await assertSucceeds(getDoc(ref(alice())));
    await assertFails(getDoc(ref(bob(), 'alice')));
    await assertFails(setDoc(ref(bob(), 'alice'), standing()));
  });

  it('rejects unknown modes, extra fields, oversized lists and malformed locks', async () => {
    await assertFails(setDoc(ref(alice()), standing({ mode: 'off' })));
    await assertFails(setDoc(ref(alice()), standing({ extra: 1 })));
    await assertFails(setDoc(ref(alice()), standing({ domains: Array.from({ length: 501 }, (_, i) => `d${i}.com`) })));
    await assertFails(setDoc(ref(alice()), standing({ lock: { scope: 'list' } })));
  });
});

describe('activeSession', () => {
  const lock = (over: Record<string, unknown> = {}) => ({
    scope: 'all',
    salt: 'AAECAwQFBgcICQoLDA0ODw==',
    hash: 'TllWe/+q+zA5/RXmBZgV3R7s4RNDSujPWinuRwWBm/A=',
    iterations: 100000,
    ...over,
  });

  it('accepts a session with a password lock', async () => {
    await assertSucceeds(setDoc(activeRef(alice()), session({ lock: lock() })));
  });

  it('accepts a session with a null lock', async () => {
    await assertSucceeds(setDoc(activeRef(alice()), session({ lock: null })));
  });

  it('still accepts a session written before locks existed', async () => {
    await assertSucceeds(setDoc(activeRef(alice()), session()));
  });

  it('rejects malformed locks', async () => {
    await assertFails(setDoc(activeRef(alice()), session({ lock: lock({ scope: 'everything' }) })));
    await assertFails(setDoc(activeRef(alice()), session({ lock: lock({ password: 'plain' }) })));
    await assertFails(setDoc(activeRef(alice()), session({ lock: lock({ iterations: 1 }) })));
    await assertFails(setDoc(activeRef(alice()), session({ lock: lock({ hash: 'x'.repeat(300) }) })));
  });

  it('lets the owner create and read the session', async () => {
    await assertSucceeds(setDoc(activeRef(alice()), session()));
    await assertSucceeds(getDoc(activeRef(alice())));
  });

  it('requires the version to increase by exactly one', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(activeRef(ctx.firestore()), session({ version: 3 })),
    );
    await assertFails(setDoc(activeRef(alice()), session({ version: 3 })));
    await assertFails(setDoc(activeRef(alice()), session({ version: 2 })));
    await assertFails(setDoc(activeRef(alice()), session({ version: 5 })));
    await assertSucceeds(setDoc(activeRef(alice()), session({ version: 4 })));
  });

  it('requires serverUpdatedAt to be the server time', async () => {
    await assertFails(setDoc(activeRef(alice()), session({ serverUpdatedAt: new Date(0) })));
  });

  it('rejects invalid enums, durations and unknown fields', async () => {
    await assertFails(setDoc(activeRef(alice()), session({ status: 'exploding' })));
    await assertFails(setDoc(activeRef(alice()), session({ blockMode: 'sometimes' })));
    await assertFails(setDoc(activeRef(alice()), session({ plannedPhaseMs: 13 * 60 * MIN })));
    await assertFails(setDoc(activeRef(alice()), session({ plannedPhaseMs: -1 })));
    await assertFails(setDoc(activeRef(alice()), session({ isAdmin: true })));
  });

  it('rejects partial updates that skip validation', async () => {
    await assertSucceeds(setDoc(activeRef(alice()), session()));
    await assertFails(updateDoc(activeRef(alice()), { status: 'idle' }));
  });
});

describe('sessions history', () => {
  const record = (over: Record<string, unknown> = {}) => ({
    sessionId: 's1',
    mode: 'pomodoro',
    phase: 'focus',
    cycleIndex: 1,
    completed: true,
    focusedMs: 25 * MIN,
    startedAt: NOW,
    endedAt: NOW + 25 * MIN,
    taskId: null,
    blocklistId: null,
    ...over,
  });

  it('allows creating a record once but never rewriting it', async () => {
    const ref = doc(alice(), 'users/alice/sessions/s1_1');
    await assertSucceeds(setDoc(ref, record()));
    await assertFails(setDoc(ref, record({ focusedMs: 1 })));
    await assertFails(deleteDoc(doc(bob(), 'users/alice/sessions/s1_1')));
  });

  it('rejects negative or oversized focus time', async () => {
    const ref = doc(alice(), 'users/alice/sessions/s2_1');
    await assertFails(setDoc(ref, record({ focusedMs: -5 })));
    await assertFails(setDoc(ref, record({ focusedMs: 25 * 60 * MIN })));
  });
});

describe('blocklists', () => {
  const list = (over: Record<string, unknown> = {}) => ({
    name: 'Social',
    domains: ['example.com'],
    androidPackages: ['com.example.app'],
    defaultMode: 'strict',
    ...over,
  });

  it('accepts a valid blocklist', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/blocklists/b1'), list()));
  });

  it('rejects oversized domain lists and bad modes', async () => {
    const many = Array.from({ length: 501 }, (_, i) => `site${i}.com`);
    await assertFails(setDoc(doc(alice(), 'users/alice/blocklists/b1'), list({ domains: many })));
    await assertFails(setDoc(doc(alice(), 'users/alice/blocklists/b1'), list({ defaultMode: 'x' })));
  });
});

describe('tasks', () => {
  const task = (over: Record<string, unknown> = {}) => ({
    title: 'Write report',
    status: 'todo',
    estimatePomodoros: 3,
    completedPomodoros: 0,
    order: 'a0',
    createdAt: NOW,
    updatedAt: NOW,
    ...over,
  });

  it('accepts a valid task and rejects invalid ones', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/tasks/t1'), task()));
    await assertFails(setDoc(doc(alice(), 'users/alice/tasks/t2'), task({ title: '' })));
    await assertFails(setDoc(doc(alice(), 'users/alice/tasks/t2'), task({ estimatePomodoros: -1 })));
    await assertFails(setDoc(doc(alice(), 'users/alice/tasks/t2'), task({ status: 'weird' })));
  });
});

describe('habits', () => {
  const habit = (over: Record<string, unknown> = {}) => ({
    name: 'Deep work',
    schedule: [1, 2, 3, 4, 5],
    target: { type: 'focusMinutes', value: 60 },
    archived: false,
    createdAt: NOW,
    ...over,
  });

  it('accepts habits and their daily logs', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'users/alice/habits/h1'), habit()));
    await assertSucceeds(
      setDoc(doc(alice(), 'users/alice/habits/h1/logs/2026-12-08'), {
        completed: true,
        source: 'auto',
        value: 75,
      }),
    );
  });

  it('rejects unknown target types and malformed log ids', async () => {
    await assertFails(
      setDoc(doc(alice(), 'users/alice/habits/h2'), habit({ target: { type: 'x', value: 1 } })),
    );
    await assertFails(
      setDoc(doc(alice(), 'users/alice/habits/h1/logs/not-a-date'), {
        completed: true,
        source: 'manual',
        value: 1,
      }),
    );
  });
});

describe('stats and devices', () => {
  it('accepts daily stats and device records', async () => {
    await assertSucceeds(
      setDoc(doc(alice(), 'users/alice/stats/2026-12-08'), { focusMs: 5 * MIN, sessions: 1 }),
    );
    await assertSucceeds(
      setDoc(doc(alice(), 'users/alice/devices/dev-a'), {
        type: 'extension',
        name: 'Chrome on Linux',
        enforcing: true,
        lastSeenAt: NOW,
      }),
    );
  });

  it('rejects invalid device types', async () => {
    await assertFails(
      setDoc(doc(alice(), 'users/alice/devices/dev-b'), {
        type: 'toaster',
        name: 'x',
        enforcing: false,
        lastSeenAt: NOW,
      }),
    );
  });
});
