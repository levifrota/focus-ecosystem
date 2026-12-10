import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, type Firestore } from 'firebase/firestore';
import { EMPTY_STANDING } from '@focus/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { saveStanding, watchStanding } from './standing';

let env: RulesTestEnvironment;
let db: Firestore;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-focus',
    firestore: { rules: readFileSync(new URL('../../../infra/firebase/firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  db = env.authenticatedContext('alice').firestore() as unknown as Firestore;
});

const lock = { scope: 'list' as const, salt: 'AAECAwQFBgcICQoLDA0ODw==', hash: 'TllWe/+q+zA5/RXmBZgV3R7s4RNDSujPWinuRwWBm/A=', iterations: 100000 };

describe('standing block', () => {
  it('reports an empty block until something is saved', async () => {
    const first = await new Promise((resolve) => {
      const stop = watchStanding(db, 'alice', (standing) => {
        stop();
        resolve(standing);
      });
    });
    expect(first).toEqual(EMPTY_STANDING);
  });

  it('saves sites, mode and password lock and delivers them to watchers', async () => {
    const received = new Promise((resolve) => {
      const stop = watchStanding(db, 'alice', (standing) => {
        if (standing.domains.length > 0) {
          stop();
          resolve(standing);
        }
      });
    });
    await saveStanding(db, 'alice', { domains: ['reddit.com'], mode: 'mindful', lock, updatedAt: 5 });
    expect(await received).toEqual({ domains: ['reddit.com'], mode: 'mindful', lock, updatedAt: 5 });
  });

  it('rejects malformed blocks and other users', async () => {
    const ref = doc(db, 'users/alice/settings/standing');
    await assertFails(setDoc(ref, { domains: ['a.com'], mode: 'nope', lock: null, updatedAt: 1 }));
    await assertFails(setDoc(ref, { domains: ['a.com'], mode: 'strict', lock: null, updatedAt: 1, extra: true }));
    await assertFails(setDoc(ref, { domains: ['a.com'], mode: 'strict', lock: { scope: 'list' }, updatedAt: 1 }));
    await assertFails(setDoc(doc(db, 'users/bob/settings/standing'), { domains: [], mode: 'strict', lock: null, updatedAt: 1 }));
  });
});
