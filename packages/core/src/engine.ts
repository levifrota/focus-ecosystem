import type { ActiveSession, FocusRecord, StartInput, TimerConfig } from './types';

export class InvalidTransitionError extends Error {
  constructor(action: string, status: string) {
    super(`Cannot ${action} while session is ${status}`);
    this.name = 'InvalidTransitionError';
  }
}

const EMPTY_CONFIG: TimerConfig = {
  focusMs: 0,
  shortBreakMs: 0,
  longBreakMs: 0,
  cyclesBeforeLongBreak: 1,
  deepWorkMs: 0,
};

export function createIdleSession(deviceId: string, now: number): ActiveSession {
  return {
    status: 'idle',
    sessionId: null,
    mode: 'pomodoro',
    phase: 'focus',
    cycleIndex: 0,
    cyclesPlanned: 0,
    startedAt: null,
    phaseStartedAt: null,
    phaseEndsAt: null,
    plannedPhaseMs: 0,
    remainingMsAtPause: null,
    config: EMPTY_CONFIG,
    blocklistId: null,
    blockMode: 'off',
    taskId: null,
    originDeviceId: deviceId,
    version: 0,
    updatedAt: now,
  };
}

function toIdle(s: ActiveSession, now: number): ActiveSession {
  return { ...createIdleSession(s.originDeviceId, now), version: s.version + 1 };
}

export function startSession(prev: ActiveSession, input: StartInput, now: number): ActiveSession {
  if (prev.status !== 'idle') throw new InvalidTransitionError('start', prev.status);
  const isDeepWork = input.mode === 'deepWork';
  const plannedPhaseMs = isDeepWork ? input.config.deepWorkMs : input.config.focusMs;
  return {
    status: 'running',
    sessionId: input.sessionId,
    mode: input.mode,
    phase: 'focus',
    cycleIndex: 1,
    cyclesPlanned: isDeepWork ? 1 : input.config.cyclesBeforeLongBreak,
    startedAt: now,
    phaseStartedAt: now,
    phaseEndsAt: now + plannedPhaseMs,
    plannedPhaseMs,
    remainingMsAtPause: null,
    config: input.config,
    blocklistId: input.blocklistId,
    blockMode: input.blockMode,
    taskId: input.taskId,
    lock: input.lock ?? null,
    originDeviceId: input.deviceId,
    version: prev.version + 1,
    updatedAt: now,
  };
}

export function remainingMs(s: ActiveSession, now: number): number {
  if (s.status === 'running' && s.phaseEndsAt !== null) return Math.max(0, s.phaseEndsAt - now);
  if (s.status === 'paused') return s.remainingMsAtPause ?? 0;
  return 0;
}

export function isPhaseExpired(s: ActiveSession, now: number): boolean {
  return s.status === 'running' && s.phaseEndsAt !== null && now >= s.phaseEndsAt;
}

export function pauseSession(s: ActiveSession, now: number): ActiveSession {
  if (s.status !== 'running') throw new InvalidTransitionError('pause', s.status);
  return {
    ...s,
    status: 'paused',
    remainingMsAtPause: remainingMs(s, now),
    phaseEndsAt: null,
    version: s.version + 1,
    updatedAt: now,
  };
}

export function resumeSession(s: ActiveSession, now: number): ActiveSession {
  if (s.status !== 'paused') throw new InvalidTransitionError('resume', s.status);
  return {
    ...s,
    status: 'running',
    phaseEndsAt: now + (s.remainingMsAtPause ?? 0),
    remainingMsAtPause: null,
    version: s.version + 1,
    updatedAt: now,
  };
}

function focusRecord(s: ActiveSession, completed: boolean, focusedMs: number, endedAt: number) {
  const record: FocusRecord = {
    sessionId: s.sessionId!,
    mode: s.mode,
    phase: 'focus',
    cycleIndex: s.cycleIndex,
    completed,
    focusedMs,
    startedAt: s.phaseStartedAt!,
    endedAt,
    taskId: s.taskId,
    blocklistId: s.blocklistId,
  };
  return record;
}

export function stopSession(
  s: ActiveSession,
  now: number,
): { next: ActiveSession; record: FocusRecord | null } {
  if (s.status === 'idle') throw new InvalidTransitionError('stop', s.status);
  const record =
    s.phase === 'focus'
      ? focusRecord(s, false, s.plannedPhaseMs - remainingMs(s, now), now)
      : null;
  return { next: toIdle(s, now), record };
}

/** Returns null when the phase is still running (or nothing is running), so racing clients are harmless. */
export function completePhase(
  s: ActiveSession,
  now: number,
): { next: ActiveSession; record: FocusRecord | null } | null {
  if (!isPhaseExpired(s, now)) return null;

  const record =
    s.phase === 'focus' ? focusRecord(s, true, s.plannedPhaseMs, s.phaseEndsAt!) : null;

  const enter = (phase: ActiveSession['phase'], plannedPhaseMs: number, cycleIndex: number) => ({
    ...s,
    phase,
    cycleIndex,
    phaseStartedAt: now,
    phaseEndsAt: now + plannedPhaseMs,
    plannedPhaseMs,
    version: s.version + 1,
    updatedAt: now,
  });

  if (s.phase === 'focus') {
    if (s.mode === 'deepWork') return { next: toIdle(s, now), record };
    if (s.cycleIndex >= s.cyclesPlanned) {
      return { next: enter('longBreak', s.config.longBreakMs, s.cycleIndex), record };
    }
    return { next: enter('shortBreak', s.config.shortBreakMs, s.cycleIndex), record };
  }
  if (s.phase === 'shortBreak') {
    return { next: enter('focus', s.config.focusMs, s.cycleIndex + 1), record };
  }
  return { next: toIdle(s, now), record };
}

/** Blocking applies only while a focus phase is actually running, regardless of whether clients advanced it. */
export function shouldBlock(s: ActiveSession, now: number): boolean {
  return (
    s.status === 'running' &&
    s.phase === 'focus' &&
    s.blockMode !== 'off' &&
    s.phaseEndsAt !== null &&
    now < s.phaseEndsAt
  );
}
