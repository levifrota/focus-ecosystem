import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { registerDevice, saveProfile, watchProfile } from './profile';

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

describe('profile', () => {
  it('saves preferences and delivers them to watchers', async () => {
    const received = new Promise<unknown>((resolve) => {
      const unsub = watchProfile(db, 'alice', (profile) => {
        if (profile) {
          unsub();
          resolve(profile);
        }
      });
    });
    await saveProfile(db, 'alice', {
      locale: 'pt-BR',
      timeZone: 'America/Sao_Paulo',
      settings: { theme: 'dark', fontScale: 'large', announceEveryMin: 10 },
    });
    expect(await received).toMatchObject({
      locale: 'pt-BR',
      settings: { theme: 'dark', fontScale: 'large', announceEveryMin: 10 },
    });
  });

  it('merges partial saves instead of overwriting other settings', async () => {
    await saveProfile(db, 'alice', {
      locale: 'en',
      timeZone: 'UTC',
      settings: { theme: 'dark', fontScale: 'large', announceEveryMin: 5 },
    });
    await saveProfile(db, 'alice', { locale: 'en', timeZone: 'UTC', settings: { theme: 'light' } });
    const snap = await getDoc(doc(db, 'users/alice'));
    expect(snap.data()?.settings).toEqual({ theme: 'light', fontScale: 'large', announceEveryMin: 5 });
  });

  it('reports a missing profile as null', async () => {
    const first = await new Promise<unknown>((resolve) => {
      const unsub = watchProfile(db, 'alice', (p) => {
        unsub();
        resolve(p);
      });
    });
    expect(first).toBeNull();
  });
});

describe('registerDevice', () => {
  it('records the device and can update its enforcement state', async () => {
    await registerDevice(db, 'alice', { id: 'dev-a', type: 'web', name: 'Firefox', enforcing: false });
    await registerDevice(db, 'alice', { id: 'dev-a', type: 'web', name: 'Firefox', enforcing: true });
    const snap = await getDoc(doc(db, 'users/alice/devices/dev-a'));
    expect(snap.data()).toMatchObject({ type: 'web', enforcing: true });
    expect(typeof snap.data()?.lastSeenAt).toBe('number');
  });

  it("cannot write into someone else's account", async () => {
    await assertFails(
      setDoc(doc(db, 'users/bob/devices/x'), { type: 'web', name: 'x', enforcing: false, lastSeenAt: 1 }),
    );
  });
});
