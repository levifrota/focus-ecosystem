import { addDays } from './day';
import type { DayStats } from './habits';

export interface WeekSummary {
  /** Seven days ending today, oldest first. */
  days: Array<{ day: string; focusMs: number; sessions: number }>;
  totalFocusMs: number;
  totalSessions: number;
  bestDay: string | null;
  /** Consecutive days with at least one completed session; an empty today does not break it. */
  streak: number;
}

export function summarizeWeek(stats: Record<string, DayStats>, today: string): WeekSummary {
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, focusMs: stats[day]?.focusMs ?? 0, sessions: stats[day]?.sessions ?? 0 };
  });

  let bestDay: string | null = null;
  let best = 0;
  for (const d of days) {
    if (d.focusMs > best) {
      best = d.focusMs;
      bestDay = d.day;
    }
  }

  let streak = 0;
  for (let day = today, i = 0; i < 3660; i++, day = addDays(day, -1)) {
    if ((stats[day]?.sessions ?? 0) > 0) streak++;
    else if (day !== today) break;
  }

  return {
    days,
    totalFocusMs: days.reduce((sum, d) => sum + d.focusMs, 0),
    totalSessions: days.reduce((sum, d) => sum + d.sessions, 0),
    bestDay,
    streak,
  };
}
