import type { ActiveSession, LockInfo, LockScope } from './types';

const ITERATIONS = 100_000;

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

/** Salted PBKDF2-SHA256 so the session document never holds the password; Android verifies the same parameters. */
export async function createLock(password: string, scope: LockScope): Promise<LockInfo> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return {
    scope,
    salt: toBase64(salt),
    iterations: ITERATIONS,
    hash: toBase64(await derive(password, salt, ITERATIONS)),
  };
}

export async function verifyLock(lock: LockInfo, password: string): Promise<boolean> {
  if (!password) return false;
  const expected = fromBase64(lock.hash);
  const actual = await derive(password, fromBase64(lock.salt), lock.iterations);
  if (expected.length !== actual.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i]! ^ expected[i]!;
  return diff === 0;
}

/** While true, pausing or stopping needs the lock password; breaks and idle sessions are never locked. */
export function isLockActive(s: ActiveSession): boolean {
  return !!s.lock && s.status !== 'idle' && s.phase === 'focus';
}
