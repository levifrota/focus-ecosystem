import { describe, expect, it } from 'vitest';
import { evaluateHabitTarget, habitProgress, habitStreak, isScheduledOn, type Habit } from './habits';

const habit = (over: Partial<Habit> = {}): Habit => ({
  name: 'Deep work',
  schedule: [],
  target: { type: 'focusMinutes', value: 60 },
  archived: false,
  createdAt: 0,
  ...over,
});

describe('evaluateHabitTarget', () => {
  it('completes a focus-minutes habit once the daily total reaches the goal', () => {
    const h = habit();
    expect(evaluateHabitTarget(h, { focusMs: 59 * 60_000, sessions: 3 })).toBeNull();
    expect(evaluateHabitTarget(h, { focusMs: 75 * 60_000, sessions: 3 })).toEqual({ value: 75 });
  });

  it('completes a sessions habit by completed session count', () => {
    const h = habit({ target: { type: 'sessions', value: 4 } });
    expect(evaluateHabitTarget(h, { focusMs: 0, sessions: 3 })).toBeNull();
    expect(evaluateHabitTarget(h, { focusMs: 0, sessions: 4 })).toEqual({ value: 4 });
  });

  it('never auto-completes manual or archived habits', () => {
    const stats = { focusMs: 10 * 60 * 60_000, sessions: 20 };
    expect(evaluateHabitTarget(habit({ target: { type: 'manual', value: 0 } }), stats)).toBeNull();
    expect(evaluateHabitTarget(habit({ archived: true }), stats)).toBeNull();
  });

  it('ignores a zero-valued goal instead of completing it for free', () => {
    expect(
      evaluateHabitTarget(habit({ target: { type: 'sessions', value: 0 } }), { focusMs: 0, sessions: 0 }),
    ).toBeNull();
  });
});

describe('isScheduledOn', () => {
  it('treats an empty schedule as every day and otherwise matches the weekday', () => {
    expect(isScheduledOn(habit(), '2026-12-08')).toBe(true);
    // 2026-12-08 is a Tuesday (2)
    expect(isScheduledOn(habit({ schedule: [1, 3] }), '2026-12-08')).toBe(false);
    expect(isScheduledOn(habit({ schedule: [2] }), '2026-12-08')).toBe(true);
  });
});

describe('habitStreak', () => {
  const done = (...days: string[]) => new Set(days);

  it('counts consecutive completed days ending today', () => {
    expect(habitStreak(habit(), done('2026-12-08', '2026-12-07', '2026-12-06'), '2026-12-08')).toBe(3);
  });

  it('keeps the streak alive while today is still open', () => {
    expect(habitStreak(habit(), done('2026-12-07', '2026-12-06'), '2026-12-08')).toBe(2);
  });

  it('breaks on a missed scheduled day', () => {
    expect(habitStreak(habit(), done('2026-12-08', '2026-12-06'), '2026-12-08')).toBe(1);
  });

  it('skips days the habit is not scheduled', () => {
    // Mon(1) and Wed(3) only: 2026-12-07 is Monday, 2026-12-09 is Wednesday.
    const h = habit({ schedule: [1, 3] });
    expect(habitStreak(h, done('2026-12-09', '2026-12-07', '2026-12-02'), '2026-12-09')).toBe(3);
  });

  it('is zero with no completions', () => {
    expect(habitStreak(habit(), done(), '2026-12-08')).toBe(0);
  });

  it('works across month and year boundaries', () => {
    expect(habitStreak(habit(), done('2027-01-01', '2026-12-31', '2026-12-30'), '2027-01-01')).toBe(3);
  });
});

describe('habitProgress', () => {
  const stats = { focusMs: 25 * 60_000 + 30_000, sessions: 1 };

  it('counts whole focus minutes toward a minutes goal', () => {
    expect(habitProgress(habit(), stats, false)).toEqual({ unit: 'minutes', current: 25, goal: 60, done: false });
  });

  it('counts sessions toward a sessions goal', () => {
    const h = habit({ target: { type: 'sessions', value: 3 } });
    expect(habitProgress(h, stats, false)).toEqual({ unit: 'sessions', current: 1, goal: 3, done: false });
  });

  it('caps progress at the goal and reports done once it is met or logged', () => {
    const h = habit({ target: { type: 'focusMinutes', value: 20 } });
    expect(habitProgress(h, stats, false)).toMatchObject({ current: 20, goal: 20, done: true });
    expect(habitProgress(habit(), stats, true)).toMatchObject({ current: 25, done: true });
  });

  it('has no numeric progress for manual habits', () => {
    const h = habit({ target: { type: 'manual', value: 0 } });
    expect(habitProgress(h, stats, true)).toEqual({ unit: null, current: 0, goal: 0, done: true });
    expect(habitProgress(h, stats, false).done).toBe(false);
  });
});
