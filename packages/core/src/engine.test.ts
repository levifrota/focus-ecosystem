import { describe, expect, it } from 'vitest';
import {
  InvalidTransitionError,
  completePhase,
  createIdleSession,
  isPhaseExpired,
  pauseSession,
  remainingMs,
  resumeSession,
  shouldBlock,
  startSession,
  stopSession,
  type StartInput,
  type TimerConfig,
} from './index';

const MIN = 60_000;
const T0 = 1_700_000_000_000;

const config: TimerConfig = {
  focusMs: 25 * MIN,
  shortBreakMs: 5 * MIN,
  longBreakMs: 15 * MIN,
  cyclesBeforeLongBreak: 2,
  deepWorkMs: 90 * MIN,
};

const input = (over: Partial<StartInput> = {}): StartInput => ({
  sessionId: 's1',
  mode: 'pomodoro',
  deviceId: 'dev-a',
  config,
  blocklistId: 'bl1',
  blockMode: 'strict',
  taskId: null,
  ...over,
});

describe('createIdleSession', () => {
  it('is idle with version 0 and nothing to block', () => {
    const s = createIdleSession('dev-a', T0);
    expect(s.status).toBe('idle');
    expect(s.version).toBe(0);
    expect(shouldBlock(s, T0)).toBe(false);
  });
});

describe('startSession', () => {
  it('starts a running focus phase ending after focusMs and bumps the version', () => {
    const s = startSession(createIdleSession('dev-a', T0), input(), T0);
    expect(s).toMatchObject({
      status: 'running',
      phase: 'focus',
      cycleIndex: 1,
      cyclesPlanned: 2,
      startedAt: T0,
      phaseStartedAt: T0,
      phaseEndsAt: T0 + 25 * MIN,
      plannedPhaseMs: 25 * MIN,
      sessionId: 's1',
      originDeviceId: 'dev-a',
      version: 1,
      updatedAt: T0,
    });
  });

  it('uses deepWorkMs for deep work mode', () => {
    const s = startSession(createIdleSession('dev-a', T0), input({ mode: 'deepWork' }), T0);
    expect(s.plannedPhaseMs).toBe(90 * MIN);
    expect(s.phaseEndsAt).toBe(T0 + 90 * MIN);
  });

  it('refuses to start while a session is already active', () => {
    const running = startSession(createIdleSession('dev-a', T0), input(), T0);
    expect(() => startSession(running, input({ sessionId: 's2' }), T0 + 1)).toThrow(
      InvalidTransitionError,
    );
  });
});

describe('remainingMs / isPhaseExpired', () => {
  const running = startSession(createIdleSession('dev-a', T0), input(), T0);

  it('counts down while running and clamps at zero', () => {
    expect(remainingMs(running, T0 + 10 * MIN)).toBe(15 * MIN);
    expect(remainingMs(running, T0 + 99 * MIN)).toBe(0);
  });

  it('is frozen while paused and zero when idle', () => {
    const paused = pauseSession(running, T0 + 10 * MIN);
    expect(remainingMs(paused, T0 + 50 * MIN)).toBe(15 * MIN);
    expect(remainingMs(createIdleSession('dev-a', T0), T0)).toBe(0);
  });

  it('expires exactly at phaseEndsAt', () => {
    expect(isPhaseExpired(running, T0 + 25 * MIN - 1)).toBe(false);
    expect(isPhaseExpired(running, T0 + 25 * MIN)).toBe(true);
  });
});

describe('pause / resume', () => {
  const running = startSession(createIdleSession('dev-a', T0), input(), T0);

  it('pause stores remaining time and clears the end timestamp', () => {
    const paused = pauseSession(running, T0 + 10 * MIN);
    expect(paused).toMatchObject({
      status: 'paused',
      phaseEndsAt: null,
      remainingMsAtPause: 15 * MIN,
      version: 2,
    });
  });

  it('resume restores the end timestamp from the remaining time', () => {
    const paused = pauseSession(running, T0 + 10 * MIN);
    const resumed = resumeSession(paused, T0 + 30 * MIN);
    expect(resumed).toMatchObject({
      status: 'running',
      phaseEndsAt: T0 + 45 * MIN,
      remainingMsAtPause: null,
      version: 3,
    });
  });

  it('rejects invalid transitions', () => {
    expect(() => resumeSession(running, T0)).toThrow(InvalidTransitionError);
    expect(() => pauseSession(createIdleSession('dev-a', T0), T0)).toThrow(InvalidTransitionError);
  });
});

describe('stopSession', () => {
  it('returns to idle and reports an aborted focus phase with elapsed time', () => {
    const running = startSession(createIdleSession('dev-a', T0), input(), T0);
    const { next, record: aborted } = stopSession(running, T0 + 10 * MIN);
    expect(next.status).toBe('idle');
    expect(next.version).toBe(running.version + 1);
    expect(aborted).toMatchObject({
      sessionId: 's1',
      phase: 'focus',
      cycleIndex: 1,
      completed: false,
      focusedMs: 10 * MIN,
    });
  });

  it('counts only time before the pause when stopped while paused', () => {
    const running = startSession(createIdleSession('dev-a', T0), input(), T0);
    const paused = pauseSession(running, T0 + 10 * MIN);
    const { record: aborted } = stopSession(paused, T0 + 60 * MIN);
    expect(aborted?.focusedMs).toBe(10 * MIN);
  });

  it('reports nothing when stopped during a break', () => {
    const running = startSession(createIdleSession('dev-a', T0), input(), T0);
    const result = completePhase(running, T0 + 25 * MIN);
    expect(stopSession(result!.next, T0 + 26 * MIN).record).toBeNull();
  });
});

describe('completePhase', () => {
  it('returns null when the phase has not expired or nothing is running', () => {
    const running = startSession(createIdleSession('dev-a', T0), input(), T0);
    expect(completePhase(running, T0 + 24 * MIN)).toBeNull();
    expect(completePhase(createIdleSession('dev-a', T0), T0)).toBeNull();
  });

  it('walks the pomodoro sequence: focus, short break, focus, long break, idle', () => {
    let s = startSession(createIdleSession('dev-a', T0), input(), T0);
    let now = T0 + 25 * MIN;

    const first = completePhase(s, now)!;
    expect(first.record).toMatchObject({
      phase: 'focus',
      cycleIndex: 1,
      completed: true,
      focusedMs: 25 * MIN,
    });
    s = first.next;
    expect(s).toMatchObject({ phase: 'shortBreak', status: 'running', plannedPhaseMs: 5 * MIN });
    expect(shouldBlock(s, now)).toBe(false);

    now += 5 * MIN;
    s = completePhase(s, now)!.next;
    expect(s).toMatchObject({ phase: 'focus', cycleIndex: 2, plannedPhaseMs: 25 * MIN });
    expect(shouldBlock(s, now)).toBe(true);

    now += 25 * MIN;
    s = completePhase(s, now)!.next;
    expect(s).toMatchObject({ phase: 'longBreak', plannedPhaseMs: 15 * MIN });

    now += 15 * MIN;
    const last = completePhase(s, now)!;
    expect(last.record).toBeNull();
    expect(last.next.status).toBe('idle');
    expect(last.next.version).toBeGreaterThan(s.version);
  });

  it('finishes a deep work session straight to idle', () => {
    const s = startSession(createIdleSession('dev-a', T0), input({ mode: 'deepWork' }), T0);
    const result = completePhase(s, T0 + 90 * MIN)!;
    expect(result.record).toMatchObject({ phase: 'focus', focusedMs: 90 * MIN });
    expect(result.next.status).toBe('idle');
  });

  it('starts the next phase at the time of completion', () => {
    const s = startSession(createIdleSession('dev-a', T0), input(), T0);
    const late = T0 + 30 * MIN;
    const { next } = completePhase(s, late)!;
    expect(next.phaseStartedAt).toBe(late);
    expect(next.phaseEndsAt).toBe(late + 5 * MIN);
  });
});

describe('shouldBlock', () => {
  const running = startSession(createIdleSession('dev-a', T0), input(), T0);

  it('blocks only during a running focus phase', () => {
    expect(shouldBlock(running, T0 + MIN)).toBe(true);
    expect(shouldBlock(pauseSession(running, T0 + MIN), T0 + 2 * MIN)).toBe(false);
  });

  it('stops blocking at phaseEndsAt even if no client has advanced the phase yet', () => {
    expect(shouldBlock(running, T0 + 25 * MIN)).toBe(false);
  });

  it('never blocks when block mode is off', () => {
    const off = startSession(createIdleSession('dev-a', T0), input({ blockMode: 'off' }), T0);
    expect(shouldBlock(off, T0 + MIN)).toBe(false);
  });
});
