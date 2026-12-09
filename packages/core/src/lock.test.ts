import { describe, expect, it } from 'vitest';
import { createIdleSession, startSession } from './engine';
import { DEFAULT_TIMER_CONFIG } from './types';
import { createLock, isLockActive, verifyLock } from './lock';

describe('lock password', () => {
  it('accepts the password it was created with and rejects others', async () => {
    const lock = await createLock('correct horse', 'all');
    expect(lock.scope).toBe('all');
    expect(await verifyLock(lock, 'correct horse')).toBe(true);
    expect(await verifyLock(lock, 'wrong')).toBe(false);
    expect(await verifyLock(lock, '')).toBe(false);
  });

  it('never stores the password and salts every lock differently', async () => {
    const a = await createLock('same', 'list');
    const b = await createLock('same', 'list');
    expect(JSON.stringify(a)).not.toContain('same');
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });

  it('matches fixed PBKDF2-SHA256 vectors so other platforms can verify it', async () => {
    const salt = 'AAECAwQFBgcICQoLDA0ODw==';
    const lock = (hash: string) => ({ scope: 'list' as const, salt, iterations: 1000, hash });
    expect(await verifyLock(lock('TllWe/+q+zA5/RXmBZgV3R7s4RNDSujPWinuRwWBm/A='), 'focus')).toBe(true);
    expect(await verifyLock(lock('XT+Csr8GNyHlQq2AYgqlmGRFCFJFqHTk7D033YX8Kl0='), 'sénha ✓')).toBe(true);
  });
});

describe('isLockActive', () => {
  const start = async (withLock: boolean) =>
    startSession(
      createIdleSession('dev', 0),
      {
        sessionId: 's',
        mode: 'pomodoro',
        deviceId: 'dev',
        config: DEFAULT_TIMER_CONFIG,
        blocklistId: null,
        blockMode: 'strict',
        taskId: null,
        lock: withLock ? await createLock('pw', 'all') : null,
      },
      1000,
    );

  it('is active only during a focus phase of a session that has a lock', async () => {
    const locked = await start(true);
    expect(isLockActive(locked)).toBe(true);
    expect(isLockActive({ ...locked, phase: 'shortBreak' })).toBe(false);
    expect(isLockActive({ ...locked, status: 'idle' })).toBe(false);
    expect(isLockActive(await start(false))).toBe(false);
    expect(isLockActive(createIdleSession('dev', 0))).toBe(false);
  });
});
