import { InvalidTransitionError } from './engine';

export type SyncErrorKind = 'conflict' | 'denied' | 'offline' | 'failed';

/** Distinguishes a real connection problem from a backend that rejects the request (e.g. rules not deployed). */
export function syncErrorKind(error: unknown, online: boolean): SyncErrorKind {
  if (error instanceof InvalidTransitionError) return 'conflict';
  const code = (error as { code?: string } | null | undefined)?.code;
  if (code === 'permission-denied') return 'denied';
  if (code === 'unavailable' || code === 'deadline-exceeded' || !online) return 'offline';
  return 'failed';
}
