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
export function authErrorKey(code: string | undefined): string {
  return KEYS[(code ?? '').replace(/^auth\//, '')] ?? 'auth.error';
}
