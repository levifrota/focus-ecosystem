const KEYS: Record<string, string> = {
  'invalid-credential': 'auth.errors.invalid',
  'wrong-password': 'auth.errors.invalid',
  'user-not-found': 'auth.errors.invalid',
  'invalid-email': 'auth.errors.invalid',
  'email-already-in-use': 'auth.errors.emailInUse',
  'weak-password': 'auth.errors.weakPassword',
  'network-request-failed': 'auth.errors.network',
  'too-many-requests': 'auth.errors.tooManyRequests',
  'invalid-api-key': 'auth.errors.config',
  'operation-not-allowed': 'auth.errors.config',
  'configuration-not-found': 'auth.errors.config',
};

/** Message key for a Firebase error code; the web SDK prefixes codes with `auth/`, native plugins may not. */
export function authErrorKey(code: string | undefined, fallback = 'auth.error'): string {
  return KEYS[(code ?? '').replace(/^auth\//, '')] ?? fallback;
}

const CANCELLED = new Set(['popup-closed-by-user', 'cancelled-popup-request', 'SIGN_IN_CANCELED', 'CANCELED']);

/** The user dismissed the Google account picker; that is not an error worth showing. */
export function isAuthCancelled(code: string | undefined): boolean {
  return CANCELLED.has((code ?? '').replace(/^auth\//, ''));
}
