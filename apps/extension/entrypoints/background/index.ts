import { defineBackground } from '#imports';
import { browser } from 'wxt/browser';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  DEFAULT_TIMER_CONFIG,
  EMPTY_STANDING,
  completePhase,
  createIdleSession,
  pauseSession,
  resumeSession,
  startSession,
  stopSession,
  syncErrorKind,
  type ActiveSession,
  type StandingBlock,
} from '@focus/core';
import {
  applyFocusProgress,
  commitTransition,
  createFirebase,
  registerDevice,
  saveProfile,
  watchActiveSession,
  watchCollection,
  watchProfile,
  watchStanding,
  type TransitionStep,
} from '@focus/firebase';
import { createEnforcer, type Dnr } from '../../lib/enforcer';
import {
  EMPTY_STATE,
  STATE_KEY,
  type ExtensionState,
  type FailureReason,
  type Request,
  type Response,
} from '../../lib/messages';

const EXPIRY_ALARM = 'focus-expiry';
const KEEPALIVE_ALARM = 'focus-keepalive';
const MINDFUL_ALLOW_MS = 5 * 60_000;

export default defineBackground(() => {
  const env = import.meta.env;
  const { auth, db } = createFirebase(
    {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    },
    {
      // IndexedDB persistence is unreliable in service workers; the shared session is re-read on wake.
      persistence: 'memory',
      emulator:
        env.VITE_USE_EMULATOR === 'true'
          ? { firestoreHost: 'localhost', firestorePort: 8080, authUrl: 'http://localhost:9099' }
          : undefined,
    },
  );

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let uid: string | null = null;
  let session: ActiveSession | null = null;
  let standing: StandingBlock = EMPTY_STANDING;
  let state: ExtensionState = EMPTY_STATE;
  let stops: Array<() => void> = [];
  let lastEnforcing: boolean | null = null;

  const deviceId = (async () => {
    const stored = (await browser.storage.local.get('deviceId')).deviceId as string | undefined;
    if (stored) return stored;
    const created = crypto.randomUUID();
    await browser.storage.local.set({ deviceId: created });
    return created;
  })();

  const enforcer = createEnforcer({
    dnr: browser.declarativeNetRequest as unknown as Dnr,
    extensionOrigin: new URL(browser.runtime.getURL('/')).origin,
    loadDomains: async (blocklistId) => {
      if (!uid) return [];
      const snap = await getDoc(doc(db, `users/${uid}/blocklists/${blocklistId}`));
      return snap.exists() ? ((snap.data().domains as string[]) ?? []) : [];
    },
    now: () => Date.now(),
    allowances: {
      get: async () => ((await browser.storage.local.get('allowances')).allowances ?? {}) as Record<string, number>,
      set: (value) => browser.storage.local.set({ allowances: value }),
    },
  });

  async function publish(patch: Partial<ExtensionState>): Promise<void> {
    state = { ...state, ...patch };
    await browser.storage.local.set({ [STATE_KEY]: state });
  }

  async function onSession(next: ActiveSession): Promise<void> {
    session = next;
    let enforcement = { enforcing: false, domains: 0 };
    try {
      enforcement = await enforcer.reconcile(next, standing);
    } catch (cause) {
      // Rules stay as they were; the keepalive alarm retries shortly.
      console.error('[focus] enforcement failed', cause);
    }

    if (next.status === 'running' && next.phaseEndsAt !== null) {
      await browser.alarms.create(EXPIRY_ALARM, { when: next.phaseEndsAt + 250 });
    } else {
      await browser.alarms.clear(EXPIRY_ALARM);
    }

    await browser.action.setBadgeText({ text: enforcement.enforcing ? 'ON' : '' });
    await publish({ session: next, enforcement, ready: true });

    if (uid && enforcement.enforcing !== lastEnforcing) {
      lastEnforcing = enforcement.enforcing;
      void registerDevice(db, uid, {
        id: await deviceId,
        type: 'extension',
        name: 'Browser extension',
        enforcing: enforcement.enforcing,
      }).catch(() => {});
    }
  }

  // The standing block applies with or without a session, so an idle one stands in until the real one arrives.
  async function onStanding(next: StandingBlock): Promise<void> {
    standing = next;
    await publish({ standing: next });
    await onSession(session ?? createIdleSession(await deviceId, Date.now()));
  }

  async function attach(nextUid: string | null): Promise<void> {
    stops.forEach((stop) => stop());
    stops = [];
    uid = nextUid;
    lastEnforcing = null;

    if (!nextUid) {
      session = null;
      standing = EMPTY_STANDING;
      await enforcer.reconcile(createIdleSession(await deviceId, Date.now()), standing).catch(() => {});
      await browser.action.setBadgeText({ text: '' });
      await publish({ ...EMPTY_STATE, ready: true });
      return;
    }

    const id = await deviceId;
    await publish({ signedIn: true, email: auth.currentUser?.email ?? null });
    stops.push(
      watchActiveSession(db, nextUid, id, (next) => void onSession(next)),
      watchStanding(db, nextUid, (next) => void onStanding(next)),
      watchCollection<{ name: string }>(db, nextUid, 'blocklists', 'createdAt', (items) => {
        void publish({ blocklists: items.map((i) => ({ id: i.id, name: i.name })) });
      }),
      watchProfile(db, nextUid, (profile) => {
        void publish({
          profile: profile ? ({ locale: profile.locale, ...profile.settings } as ExtensionState['profile']) : null,
        });
      }),
    );
  }

  async function run(build: (at: number) => TransitionStep): Promise<Response> {
    if (!uid) return { ok: false, reason: 'auth' };
    try {
      const at = Date.now();
      const result = await commitTransition(db, uid, await deviceId, { now: at, timeZone }, build(at));
      if (result?.record) void applyFocusProgress(db, uid, result.record, timeZone).catch(() => {});
      return { ok: true };
    } catch (cause) {
      console.error('[focus] transition failed', cause);
      return { ok: false, reason: syncErrorKind(cause, navigator.onLine) };
    }
  }

  async function handle(request: Request): Promise<Response> {
    switch (request.type) {
      case 'sign-in':
        try {
          await signInWithEmailAndPassword(auth, request.email, request.password);
          return { ok: true };
        } catch {
          return { ok: false, reason: 'auth' };
        }
      case 'sign-out':
        await signOut(auth);
        return { ok: true };
      case 'start':
        return run((at) => (cur) => ({
          next: startSession(
            cur,
            {
              sessionId: crypto.randomUUID(),
              mode: request.mode,
              deviceId: cur.originDeviceId,
              config: DEFAULT_TIMER_CONFIG,
              blocklistId: request.blocklistId,
              blockMode: request.blockMode,
              taskId: null,
            },
            at,
          ),
        }));
      case 'pause':
        return run((at) => (cur) => ({ next: pauseSession(cur, at) }));
      case 'resume':
        return run((at) => (cur) => ({ next: resumeSession(cur, at) }));
      case 'stop':
        return run((at) => (cur) => stopSession(cur, at));
      case 'allow': {
        const current = session ?? createIdleSession(await deviceId, Date.now());
        const allowed = await enforcer.allow(current, request.domain, MINDFUL_ALLOW_MS, standing);
        return allowed ? { ok: true } : { ok: false, reason: 'conflict' };
      }
      case 'save-preferences': {
        if (!uid) return { ok: false, reason: 'auth' };
        const { locale, theme, fontScale, announceEveryMin } = request.preferences;
        try {
          await saveProfile(db, uid, { locale, timeZone, settings: { theme, fontScale, announceEveryMin } });
          return { ok: true };
        } catch {
          return { ok: false, reason: 'offline' as FailureReason };
        }
      }
    }
  }

  // Listeners are registered synchronously so the worker can be woken by alarms and messages.
  const ready = auth.authStateReady();
  browser.runtime.onMessage.addListener((message: Request, _sender, sendResponse) => {
    void ready.then(() => handle(message)).then(sendResponse);
    return true;
  });
  browser.alarms.onAlarm.addListener((alarm) => {
    void ready.then(async () => {
      if (alarm.name === EXPIRY_ALARM) await run((at) => (cur) => completePhase(cur, at));
      else if (alarm.name === KEEPALIVE_ALARM && uid) await onSession(session ?? createIdleSession(await deviceId, Date.now()));
    });
  });

  // The 30s keepalive wakes a suspended worker, which re-attaches the Firestore listener on startup.
  void browser.alarms.create(KEEPALIVE_ALARM, { periodInMinutes: 0.5 });
  onAuthStateChanged(auth, (user) => void attach(user?.uid ?? null));
});
