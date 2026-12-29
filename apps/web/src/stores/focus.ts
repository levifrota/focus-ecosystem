import { defineStore } from 'pinia';
import { computed, ref, shallowRef, watch } from 'vue';
import {
  DEFAULT_TIMER_CONFIG,
  completePhase,
  createIdleSession,
  isPhaseExpired,
  pauseSession,
  remainingMs,
  resumeSession,
  shouldBlock,
  startSession,
  stopSession,
  syncErrorKind,
  type ActiveSession,
  type BlockMode,
  type LockInfo,
  type SessionMode,
  type SyncErrorKind,
  type TimerConfig,
} from '@focus/core';
import { applyProgress, commit, watchSession, type TransitionStep } from '../lib/focusGateway';
import { getDeviceId } from '../lib/device';
import { useAuthStore } from './auth';

const CONFIG_KEY = 'focus.timerConfig';
const BLOCKLIST_KEY = 'focus.blocklistId';
const BLOCK_MODE_KEY = 'focus.blockMode';

function loadBlockMode(): BlockMode {
  const stored = localStorage.getItem(BLOCK_MODE_KEY);
  return stored === 'mindful' || stored === 'off' ? stored : 'strict';
}

function loadTimerConfig(): TimerConfig {
  try {
    const raw = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null');
    const pick = (key: keyof TimerConfig, min: number, max: number) =>
      Number.isInteger(raw?.[key]) && raw[key] >= min && raw[key] <= max
        ? (raw[key] as number)
        : DEFAULT_TIMER_CONFIG[key];
    const hour = 12 * 60 * 60_000;
    return {
      focusMs: pick('focusMs', 60_000, hour),
      shortBreakMs: pick('shortBreakMs', 60_000, hour),
      longBreakMs: pick('longBreakMs', 60_000, hour),
      cyclesBeforeLongBreak: pick('cyclesBeforeLongBreak', 1, 12),
      deepWorkMs: pick('deepWorkMs', 60_000, hour),
    };
  } catch {
    return { ...DEFAULT_TIMER_CONFIG };
  }
}

export const useFocusStore = defineStore('focus', () => {
  const auth = useAuthStore();
  const deviceId = getDeviceId();

  const session = shallowRef<ActiveSession>(createIdleSession(deviceId, Date.now()));
  const loaded = shallowRef(false);
  const error = shallowRef<SyncErrorKind | null>(null);
  const now = shallowRef(Date.now());
  const timerConfig = ref<TimerConfig>(loadTimerConfig());
  const blockMode = ref<BlockMode>(loadBlockMode());
  const blocklistId = ref<string | null>(localStorage.getItem(BLOCKLIST_KEY));
  watch(blockMode, (mode) => localStorage.setItem(BLOCK_MODE_KEY, mode));
  watch(blocklistId, (id) => (id ? localStorage.setItem(BLOCKLIST_KEY, id) : localStorage.removeItem(BLOCKLIST_KEY)));

  const remaining = computed(() => remainingMs(session.value, now.value));
  const blocking = computed(() => shouldBlock(session.value, now.value));

  let unsubscribe: (() => void) | undefined;
  watch(
    () => auth.uid,
    (uid) => {
      unsubscribe?.();
      unsubscribe = undefined;
      loaded.value = false;
      if (!uid) {
        session.value = createIdleSession(deviceId, Date.now());
        return;
      }
      unsubscribe = watchSession(
        uid,
        deviceId,
        (next) => {
          session.value = next;
          loaded.value = true;
        },
        (cause) => {
          console.warn('[focus] session listener failed', cause);
          error.value = syncErrorKind(cause, navigator.onLine);
        },
      );
    },
    { immediate: true },
  );

  async function run(build: (at: number) => TransitionStep): Promise<void> {
    const uid = auth.uid;
    if (!uid) return;
    error.value = null;
    const at = Date.now();
    try {
      const result = await commit(uid, deviceId, at, build(at));
      // Task and habit bookkeeping must not fail the session transition itself.
      if (result?.record) void applyProgress(uid, result.record).catch(() => {});
    } catch (cause) {
      console.warn('[focus] session update failed', cause);
      error.value = syncErrorKind(cause, navigator.onLine);
    }
  }

  const finalize = () => run((at) => (cur) => completePhase(cur, at));

  let tickTimer: ReturnType<typeof setInterval> | undefined;
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;

  watch(session, (s) => {
    now.value = Date.now();

    if (s.status === 'running' && !tickTimer) {
      tickTimer = setInterval(() => {
        now.value = Date.now();
      }, 1000);
    } else if (s.status !== 'running' && tickTimer) {
      clearInterval(tickTimer);
      tickTimer = undefined;
    }

    clearTimeout(expiryTimer);
    if (s.status === 'running' && s.phaseEndsAt !== null) {
      // Non-origin devices wait a moment so the device that started the phase normally finalizes it.
      const grace = s.originDeviceId === deviceId ? 0 : 1500;
      expiryTimer = setTimeout(finalize, Math.max(0, s.phaseEndsAt - Date.now()) + grace);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    now.value = Date.now();
    if (isPhaseExpired(session.value, now.value)) void finalize();
  });

  return {
    session,
    loaded,
    error,
    timerConfig,
    blockMode,
    blocklistId,
    remainingMs: remaining,
    blocking,
    start: (mode: SessionMode, taskId: string | null = null, lock: LockInfo | null = null, config: TimerConfig = timerConfig.value) =>
      run((at) => (cur) => ({
        next: startSession(
          cur,
          {
            sessionId: crypto.randomUUID(),
            mode,
            deviceId,
            config,
            blocklistId: blocklistId.value,
            blockMode: lock ? 'strict' : blockMode.value,
            taskId,
            lock,
          },
          at,
        ),
      })),
    pause: () => run((at) => (cur) => ({ next: pauseSession(cur, at) })),
    resume: () => run((at) => (cur) => ({ next: resumeSession(cur, at) })),
    stop: () => run((at) => (cur) => stopSession(cur, at)),
    saveTimerConfig(config: TimerConfig) {
      timerConfig.value = config;
      localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    },
  };
});
