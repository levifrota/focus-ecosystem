import type { ActiveSession, Phase } from './types';

export type SessionChange =
  | { type: 'started'; minutes: number }
  | { type: 'paused' }
  | { type: 'resumed' }
  | { type: 'stopped' }
  | { type: 'phaseEnded'; phase: Phase };

/** What a screen reader user should hear when the shared session changes; null for silent updates. */
export function describeSessionChange(
  prev: ActiveSession | null,
  next: ActiveSession,
): SessionChange | null {
  if (!prev) return null;

  if (prev.status === 'idle') {
    return next.status === 'idle'
      ? null
      : { type: 'started', minutes: Math.round(next.plannedPhaseMs / 60_000) };
  }

  if (next.status === 'idle') {
    const finishedNaturally =
      prev.status === 'running' && prev.phaseEndsAt !== null && next.updatedAt >= prev.phaseEndsAt;
    return finishedNaturally ? { type: 'phaseEnded', phase: prev.phase } : { type: 'stopped' };
  }

  if (prev.phase !== next.phase) return { type: 'phaseEnded', phase: prev.phase };
  if (prev.status === 'running' && next.status === 'paused') return { type: 'paused' };
  if (prev.status === 'paused' && next.status === 'running') return { type: 'resumed' };
  return null;
}

/** Returns the minute count to announce now, or null; the final minute is always announced. */
export function minuteToAnnounce(
  remainingMs: number,
  lastAnnounced: number | null,
  everyMin: number,
): number | null {
  if (remainingMs <= 0) return null;
  const minutes = Math.ceil(remainingMs / 60_000);
  if (minutes === lastAnnounced) return null;
  if (minutes === 1) return 1;
  return everyMin > 0 && minutes % everyMin === 0 ? minutes : null;
}
