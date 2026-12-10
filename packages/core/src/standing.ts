import type { LockInfo } from './types';

/** Websites blocked in the browser at all times, with no focus session needed. */
export interface StandingBlock {
  domains: string[];
  /** `strict` redirects to the block page; `mindful` makes you breathe before continuing. */
  mode: 'strict' | 'mindful';
  /** When set, loosening this block needs the password. */
  lock: LockInfo | null;
  updatedAt: number;
}

export const EMPTY_STANDING: StandingBlock = { domains: [], mode: 'strict', lock: null, updatedAt: 0 };

/** True when moving from `prev` to `next` makes blocking easier to avoid, which a password must approve. */
export function weakensStanding(prev: StandingBlock, next: StandingBlock): boolean {
  if (!prev.lock) return false;
  const kept = new Set(next.domains);
  const removedSite = prev.domains.some((domain) => !kept.has(domain));
  const softerMode = prev.mode === 'strict' && next.mode === 'mindful';
  const lockChanged = !next.lock || next.lock.hash !== prev.lock.hash || next.lock.salt !== prev.lock.salt;
  return removedSite || softerMode || lockChanged;
}
