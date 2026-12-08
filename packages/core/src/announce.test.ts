import { describe, expect, it } from 'vitest';
import { createIdleSession, pauseSession, resumeSession, startSession, stopSession } from './engine';
import { completePhase } from './engine';
import { describeSessionChange, minuteToAnnounce } from './announce';
import type { StartInput, TimerConfig } from './types';

const MIN = 60_000;
const T0 = 1_700_000_000_000;
const config: TimerConfig = {
  focusMs: 25 * MIN,
  shortBreakMs: 5 * MIN,
  longBreakMs: 15 * MIN,
  cyclesBeforeLongBreak: 2,
  deepWorkMs: 90 * MIN,
};
const input: StartInput = {
  sessionId: 's1',
  mode: 'pomodoro',
  deviceId: 'a',
  config,
  blocklistId: null,
  blockMode: 'off',
  taskId: null,
};

const idle = createIdleSession('a', T0);
const running = startSession(idle, input, T0);

describe('describeSessionChange', () => {
  it('describes each transition', () => {
    expect(describeSessionChange(idle, running)).toEqual({ type: 'started', minutes: 25 });
    const paused = pauseSession(running, T0 + MIN);
    expect(describeSessionChange(running, paused)).toEqual({ type: 'paused' });
    expect(describeSessionChange(paused, resumeSession(paused, T0 + 2 * MIN))).toEqual({
      type: 'resumed',
    });
    expect(describeSessionChange(running, stopSession(running, T0 + MIN).next)).toEqual({
      type: 'stopped',
    });
    const afterFocus = completePhase(running, T0 + 25 * MIN)!.next;
    expect(describeSessionChange(running, afterFocus)).toEqual({
      type: 'phaseEnded',
      phase: 'focus',
    });
  });

  it('reports a finished session as the last phase ending, not as stopped', () => {
    const lastBreak = completePhase(
      completePhase(
        completePhase(running, T0 + 25 * MIN)!.next,
        T0 + 30 * MIN,
      )!.next,
      T0 + 55 * MIN,
    )!.next;
    const done = completePhase(lastBreak, T0 + 70 * MIN)!.next;
    expect(describeSessionChange(lastBreak, done)).toEqual({
      type: 'phaseEnded',
      phase: 'longBreak',
    });
  });

  it('ignores updates that do not change what the user hears', () => {
    expect(describeSessionChange(running, { ...running, version: running.version + 1 })).toBeNull();
    expect(describeSessionChange(null, running)).toBeNull();
  });
});

describe('minuteToAnnounce', () => {
  it('announces on multiples of the interval and at the final minute', () => {
    expect(minuteToAnnounce(20 * MIN, null, 5)).toBe(20);
    expect(minuteToAnnounce(20 * MIN - 1, null, 5)).toBe(20);
    expect(minuteToAnnounce(17 * MIN, null, 5)).toBeNull();
    expect(minuteToAnnounce(MIN, null, 5)).toBe(1);
    expect(minuteToAnnounce(30_000, null, 5)).toBe(1);
  });

  it('does not repeat a minute that was already announced', () => {
    expect(minuteToAnnounce(20 * MIN, 20, 5)).toBeNull();
  });

  it('stays silent when the interval is zero except for the final minute', () => {
    expect(minuteToAnnounce(20 * MIN, null, 0)).toBeNull();
    expect(minuteToAnnounce(MIN, null, 0)).toBe(1);
  });

  it('never announces an empty timer', () => {
    expect(minuteToAnnounce(0, null, 5)).toBeNull();
  });
});
