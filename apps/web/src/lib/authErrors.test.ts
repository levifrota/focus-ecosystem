import { describe, expect, it } from 'vitest';
import { authErrorKey } from './authErrors';

describe('authErrorKey', () => {
  it.each([
    ['auth/invalid-credential', 'auth.errors.invalid'],
    ['auth/wrong-password', 'auth.errors.invalid'],
    ['auth/user-not-found', 'auth.errors.invalid'],
    ['auth/invalid-email', 'auth.errors.invalid'],
    ['auth/email-already-in-use', 'auth.errors.emailInUse'],
    ['auth/weak-password', 'auth.errors.weakPassword'],
    ['auth/network-request-failed', 'auth.errors.network'],
    ['auth/too-many-requests', 'auth.errors.tooManyRequests'],
    ['auth/invalid-api-key', 'auth.errors.config'],
    ['auth/operation-not-allowed', 'auth.errors.config'],
    ['auth/configuration-not-found', 'auth.errors.config'],
  ])('maps %s', (code, key) => {
    expect(authErrorKey(code)).toBe(key);
  });

  it('accepts native plugin codes without the auth/ prefix and falls back for unknown ones', () => {
    expect(authErrorKey('invalid-credential')).toBe('auth.errors.invalid');
    expect(authErrorKey('something-else')).toBe('auth.error');
    expect(authErrorKey(undefined)).toBe('auth.error');
  });
});
