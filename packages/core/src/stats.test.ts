import { describe, expect, it } from 'vitest';
import { addDays } from './day';
import { summarizeWeek } from './stats';

const MIN = 60_000;
const today = '2026-12-08';

describe('addDays', () => {
  it('moves across month and year boundaries', () => {
    expect(addDays('2026-12-08', -1)).toBe('2026-12-07');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('summarizeWeek', () => {
  it('lists the last seven days oldest first and fills missing days with zeros', () => {
    const summary = summarizeWeek({ '2026-12-08': { focusMs: 25 * MIN, sessions: 1 } }, today);
    expect(summary.days.map((d) => d.day)).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
    ]);
    expect(summary.days[6]).toEqual({ day: '2026-12-08', focusMs: 25 * MIN, sessions: 1 });
    expect(summary.days[0]).toEqual({ day: '2026-12-02', focusMs: 0, sessions: 0 });
  });

  it('totals the week and ignores older days', () => {
    const summary = summarizeWeek(
      {
        '2026-12-08': { focusMs: 50 * MIN, sessions: 2 },
        '2026-12-05': { focusMs: 25 * MIN, sessions: 1 },
        '2026-11-01': { focusMs: 999 * MIN, sessions: 9 },
      },
      today,
    );
    expect(summary.totalFocusMs).toBe(75 * MIN);
    expect(summary.totalSessions).toBe(3);
  });

  it('finds the best day, or none when nothing was focused', () => {
    const stats = { '2026-12-05': { focusMs: 90 * MIN, sessions: 3 }, '2026-12-07': { focusMs: 30 * MIN, sessions: 1 } };
    expect(summarizeWeek(stats, today).bestDay).toBe('2026-12-05');
    expect(summarizeWeek({}, today).bestDay).toBeNull();
  });

  it('counts consecutive days with a completed session as the streak', () => {
    const session = { focusMs: 25 * MIN, sessions: 1 };
    const stats = { '2026-12-08': session, '2026-12-07': session, '2026-12-06': session, '2026-12-04': session };
    expect(summarizeWeek(stats, today).streak).toBe(3);
  });

  it('keeps the streak alive while today is still empty and counts aborted-only days as breaks', () => {
    const session = { focusMs: 25 * MIN, sessions: 1 };
    expect(summarizeWeek({ '2026-12-07': session, '2026-12-06': session }, today).streak).toBe(2);
    expect(summarizeWeek({ '2026-12-08': { focusMs: 5 * MIN, sessions: 0 } }, today).streak).toBe(0);
    expect(summarizeWeek({}, today).streak).toBe(0);
  });
});
