export type SessionStatus = 'idle' | 'running' | 'paused';
export type SessionMode = 'pomodoro' | 'deepWork';
export type Phase = 'focus' | 'shortBreak' | 'longBreak';
export type BlockMode = 'strict' | 'mindful' | 'off';
/** `list` blocks only the chosen blocklist; `all` blocks every app except the phone's allowed ones. */
export type LockScope = 'list' | 'all';

/** Password-protected strict blocking; only a salted hash of the password is ever stored. */
export interface LockInfo {
  scope: LockScope;
  salt: string;
  hash: string;
  iterations: number;
}

export interface TimerConfig {
  focusMs: number;
  shortBreakMs: number;
  longBreakMs: number;
  cyclesBeforeLongBreak: number;
  deepWorkMs: number;
}

export const DEFAULT_TIMER_CONFIG: TimerConfig = {
  focusMs: 25 * 60_000,
  shortBreakMs: 5 * 60_000,
  longBreakMs: 15 * 60_000,
  cyclesBeforeLongBreak: 4,
  deepWorkMs: 90 * 60_000,
};

/** All timestamps are epoch milliseconds; the Firebase package converts to/from Timestamp. */
export interface ActiveSession {
  status: SessionStatus;
  sessionId: string | null;
  mode: SessionMode;
  phase: Phase;
  cycleIndex: number;
  cyclesPlanned: number;
  startedAt: number | null;
  phaseStartedAt: number | null;
  phaseEndsAt: number | null;
  plannedPhaseMs: number;
  remainingMsAtPause: number | null;
  config: TimerConfig;
  blocklistId: string | null;
  blockMode: BlockMode;
  taskId: string | null;
  /** Absent on sessions written before locking existed. */
  lock?: LockInfo | null;
  originDeviceId: string;
  /** Incremented on every write; transactions reject stale versions. */
  version: number;
  updatedAt: number;
}

export interface StartInput {
  sessionId: string;
  mode: SessionMode;
  deviceId: string;
  config: TimerConfig;
  blocklistId: string | null;
  blockMode: BlockMode;
  taskId: string | null;
  lock?: LockInfo | null;
}

/** History entry for a focus phase that finished or was aborted. */
export interface FocusRecord {
  sessionId: string;
  mode: SessionMode;
  phase: 'focus';
  cycleIndex: number;
  completed: boolean;
  focusedMs: number;
  startedAt: number;
  endedAt: number;
  taskId: string | null;
  blocklistId: string | null;
}
