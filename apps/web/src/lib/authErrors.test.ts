import { describe, expect, it } from 'vitest';
import { authErrorKey, isAuthCancelled } from './authErrors';

describe('isAuthCancelled', () => {
  it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'SIGN_IN_CANCELED', 'CANCELED'])(
    'treats %s as the user backing out',
    (code) => {
      expect(isAuthCancelled(code)).toBe(true);
    },
  );

  it('does not hide real failures', () => {
    expect(isAuthCancelled('auth/network-request-failed')).toBe(false);
    expect(isAuthCancelled(undefined)).toBe(false);
  });
});

describe('authErrorKey fallback', () => {
  it('uses the given fallback for unknown codes only', () => {
    expect(authErrorKey('10', 'auth.errors.google')).toBe('auth.errors.google');
    expect(authErrorKey('auth/network-request-failed', 'auth.errors.google')).toBe('auth.errors.network');
  });
});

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
