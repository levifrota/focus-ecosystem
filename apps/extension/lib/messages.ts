import { EMPTY_STANDING, type ActiveSession, type BlockMode, type SessionMode, type StandingBlock, type SyncErrorKind } from '@focus/core';
import type { Preferences } from '@focus/ui';

export const STATE_KEY = 'focus.state';

export type FailureReason = 'auth' | SyncErrorKind;

export type Request =
  | { type: 'sign-in'; email: string; password: string }
  | { type: 'sign-out' }
  | { type: 'start'; mode: SessionMode; blockMode: BlockMode; blocklistId: string | null }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'stop' }
  | { type: 'allow'; domain: string }
  | { type: 'save-preferences'; preferences: Preferences };

export type Response = { ok: true } | { ok: false; reason: FailureReason };

/** Everything the popup, options and blocked pages need; the background worker is its only writer. */
export interface ExtensionState {
  ready: boolean;
  signedIn: boolean;
  email: string | null;
  session: ActiveSession | null;
  blocklists: Array<{ id: string; name: string }>;
  enforcement: { enforcing: boolean; domains: number };
  /** Always-on website block; managed from the web app and the phone, enforced here. */
  standing: StandingBlock;
  /** Preferences stored in the user's profile, applied by the UI pages. */
  profile: Partial<Preferences> | null;
}

export const EMPTY_STATE: ExtensionState = {
  ready: false,
  signedIn: false,
  email: null,
  session: null,
  blocklists: [],
  enforcement: { enforcing: false, domains: 0 },
  standing: EMPTY_STANDING,
  profile: null,
};
