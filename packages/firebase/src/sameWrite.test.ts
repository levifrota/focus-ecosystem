import { createIdleSession, startSession, type StartInput } from '@focus/core';
import { describe, expect, it } from 'vitest';
import { isSameWrite } from './session';

const input: StartInput = {
  sessionId: 's1',
  mode: 'pomodoro',
  deviceId: 'dev-a',
  config: { focusMs: 1500000, shortBreakMs: 300000, longBreakMs: 900000, cyclesBeforeLongBreak: 4, deepWorkMs: 5400000 },
  blocklistId: null,
  blockMode: 'strict',
  taskId: null,
};

describe('isSameWrite', () => {
  const idle = createIdleSession('dev-a', 1000);
  const attempted = startSession(idle, input, 2000);

  it('recognises the stored copy of a write that already landed', () => {
    expect(isSameWrite({ ...attempted }, attempted)).toBe(true);
  });

  it('does not mistake a newer or foreign session for it', () => {
    expect(isSameWrite({ ...attempted, version: attempted.version + 1 }, attempted)).toBe(false);
    expect(isSameWrite({ ...attempted, updatedAt: attempted.updatedAt + 1 }, attempted)).toBe(false);
    expect(isSameWrite({ ...attempted, sessionId: 'other' }, attempted)).toBe(false);
  });
});
