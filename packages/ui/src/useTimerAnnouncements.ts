import { watch, type Ref } from 'vue';
import { describeSessionChange, minuteToAnnounce, type ActiveSession } from '@focus/core';

export interface TimerAnnouncementDeps {
  session: Readonly<Ref<ActiveSession>>;
  loaded: Readonly<Ref<boolean>>;
  remainingMs: Readonly<Ref<number>>;
  everyMin: Readonly<Ref<number>>;
  say: (key: string, params: Record<string, unknown>, priority: 'polite' | 'assertive') => void;
}

/** Turns session changes and countdown milestones into screen reader announcements. */
export function useTimerAnnouncements(deps: TimerAnnouncementDeps): void {
  let previous: ActiveSession | null = deps.loaded.value ? deps.session.value : null;
  let lastMinute: number | null = null;

  // One watcher so a session change and its first countdown value are handled in a fixed order.
  watch([deps.session, deps.loaded, deps.remainingMs], () => {
    const next = deps.session.value;
    if (!deps.loaded.value) {
      previous = null;
      lastMinute = null;
      return;
    }

    if (next !== previous) {
      const change = describeSessionChange(previous, next);
      previous = next;
      lastMinute = Math.ceil(deps.remainingMs.value / 60_000);
      if (!change) return;
      if (change.type === 'started') deps.say('announce.started', { minutes: change.minutes }, 'polite');
      else if (change.type === 'phaseEnded') deps.say(`announce.phaseEnded.${change.phase}`, {}, 'assertive');
      else deps.say(`announce.${change.type}`, {}, 'polite');
      return;
    }

    if (next.status !== 'running') return;
    const minute = minuteToAnnounce(deps.remainingMs.value, lastMinute, deps.everyMin.value);
    if (minute === null) return;
    lastMinute = minute;
    deps.say('announce.minutesLeft', { count: minute }, 'polite');
  });
}
