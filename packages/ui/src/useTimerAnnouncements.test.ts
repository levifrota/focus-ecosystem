import { effectScope, nextTick, shallowRef } from 'vue';
import {
  DEFAULT_TIMER_CONFIG,
  completePhase,
  createIdleSession,
  pauseSession,
  startSession,
  type ActiveSession,
} from '@focus/core';
import { describe, expect, it, vi } from 'vitest';
import { useTimerAnnouncements } from './useTimerAnnouncements';

const MIN = 60_000;
const T0 = 1_700_000_000_000;

const idle = createIdleSession('a', T0);
const running = startSession(
  idle,
  {
    sessionId: 's',
    mode: 'pomodoro',
    deviceId: 'a',
    config: DEFAULT_TIMER_CONFIG,
    blocklistId: null,
    blockMode: 'off',
    taskId: null,
  },
  T0,
);

function setup(initial: ActiveSession = idle, everyMin = 5) {
  const session = shallowRef(initial);
  const loaded = shallowRef(true);
  const remainingMs = shallowRef(0);
  const everyMinRef = shallowRef(everyMin);
  const say = vi.fn();
  const scope = effectScope();
  scope.run(() => useTimerAnnouncements({ session, loaded, remainingMs, everyMin: everyMinRef, say }));
  return { session, loaded, remainingMs, say, scope };
}

describe('useTimerAnnouncements', () => {
  it('announces start, pause and phase end with the right priority', async () => {
    const { session, say } = setup();
    session.value = running;
    await nextTick();
    expect(say).toHaveBeenLastCalledWith('announce.started', { minutes: 25 }, 'polite');

    session.value = pauseSession(running, T0 + MIN);
    await nextTick();
    expect(say).toHaveBeenLastCalledWith('announce.paused', {}, 'polite');

    session.value = completePhase(running, T0 + 25 * MIN)!.next;
    await nextTick();
    expect(say).toHaveBeenLastCalledWith('announce.phaseEnded.focus', {}, 'assertive');
  });

  it('stays silent for the first snapshot after loading an already running session', async () => {
    const { session, loaded, say } = setup();
    loaded.value = false;
    await nextTick();
    session.value = running;
    loaded.value = true;
    await nextTick();
    expect(say).not.toHaveBeenCalled();
  });

  it('announces minute milestones once and never at the very start', async () => {
    const { session, remainingMs, say } = setup();
    session.value = running;
    remainingMs.value = 25 * MIN;
    await nextTick();
    say.mockClear();

    remainingMs.value = 25 * MIN - 1_000;
    await nextTick();
    expect(say).not.toHaveBeenCalled();

    remainingMs.value = 20 * MIN;
    await nextTick();
    expect(say).toHaveBeenCalledWith('announce.minutesLeft', { count: 20 }, 'polite');
    say.mockClear();

    remainingMs.value = 20 * MIN - 5_000;
    await nextTick();
    expect(say).not.toHaveBeenCalled();
  });

  it('only announces the final minute when the interval is zero', async () => {
    const { session, remainingMs, say } = setup(idle, 0);
    session.value = running;
    remainingMs.value = 25 * MIN;
    await nextTick();
    say.mockClear();
    remainingMs.value = 20 * MIN;
    await nextTick();
    expect(say).not.toHaveBeenCalled();
    remainingMs.value = 30_000;
    await nextTick();
    expect(say).toHaveBeenCalledWith('announce.minutesLeft', { count: 1 }, 'polite');
  });

  it('does not announce countdown minutes while paused', async () => {
    const { session, remainingMs, say } = setup();
    session.value = pauseSession(running, T0 + MIN);
    remainingMs.value = 15 * MIN;
    await nextTick();
    say.mockClear();
    remainingMs.value = 10 * MIN;
    await nextTick();
    expect(say).not.toHaveBeenCalled();
  });
});
