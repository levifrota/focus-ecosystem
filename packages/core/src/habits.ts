export type HabitTargetType = 'manual' | 'focusMinutes' | 'sessions';

export interface Habit {
  name: string;
  /** Weekdays 0 (Sunday) to 6; empty means every day. */
  schedule: number[];
  target: { type: HabitTargetType; value: number };
  archived: boolean;
  createdAt: number;
  currentStreak?: number;
  bestStreak?: number;
}

export interface DayStats {
  focusMs: number;
  sessions: number;
}

/** Returns the value to log when the daily stats satisfy an automatic habit, otherwise null. */
export function evaluateHabitTarget(habit: Habit, stats: DayStats): { value: number } | null {
  if (habit.archived || habit.target.value <= 0) return null;
  if (habit.target.type === 'focusMinutes') {
    const minutes = Math.floor(stats.focusMs / 60_000);
    return minutes >= habit.target.value ? { value: minutes } : null;
  }
  if (habit.target.type === 'sessions') {
    return stats.sessions >= habit.target.value ? { value: stats.sessions } : null;
  }
  return null;
}

export interface HabitProgress {
  unit: 'minutes' | 'sessions' | null;
  current: number;
  goal: number;
  done: boolean;
}

/** Today's progress toward a habit; `logged` is whether a completion log already exists for today. */
export function habitProgress(habit: Habit, stats: DayStats, logged: boolean): HabitProgress {
  const { type, value } = habit.target;
  if (type === 'manual' || value <= 0) return { unit: null, current: 0, goal: 0, done: logged };
  const raw = type === 'focusMinutes' ? Math.floor(stats.focusMs / 60_000) : stats.sessions;
  const current = Math.min(raw, value);
  return {
    unit: type === 'focusMinutes' ? 'minutes' : 'sessions',
    current,
    goal: value,
    done: logged || raw >= value,
  };
}

const toDate = (day: string) => new Date(`${day}T00:00:00Z`);

function previousDay(day: string): string {
  const d = toDate(day);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function isScheduledOn(habit: Habit, day: string): boolean {
  return habit.schedule.length === 0 || habit.schedule.includes(toDate(day).getUTCDay());
}

/** Consecutive scheduled days completed, ending today (an unfinished today does not break the streak). */
export function habitStreak(habit: Habit, completedDays: ReadonlySet<string>, today: string): number {
  let streak = 0;
  let day = today;
  for (let i = 0; i < 3660; i++, day = previousDay(day)) {
    if (!isScheduledOn(habit, day)) continue;
    if (completedDays.has(day)) streak++;
    else if (day !== today) break;
  }
  return streak;
}
