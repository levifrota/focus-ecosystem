import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_TIMER_CONFIG,
  createIdleSession,
  pauseSession,
  startSession,
  type ActiveSession,
  type BlockMode,
} from '@focus/core';
import { createEnforcer, type Dnr } from './enforcer';
import type { DnrRule } from './rules';

const MIN = 60_000;
const T0 = 1_700_000_000_000;

function fakeDnr(initial: number[] = []) {
  let ids = [...initial];
  let rules: DnrRule[] = [];
  const dnr: Dnr = {
    getDynamicRules: async () => ids.map((id) => ({ id })),
    updateDynamicRules: async ({ removeRuleIds, addRules }) => {
      ids = ids.filter((id) => !removeRuleIds.includes(id));
      ids.push(...addRules.map((r) => r.id));
      rules = addRules;
    },
  };
  return { dnr, rules: () => rules, ids: () => ids };
}

function setup(opts: { domains?: string[]; stale?: number[] } = {}) {
  const fake = fakeDnr(opts.stale);
  let clock = T0;
  let allowances: Record<string, number> = {};
  const loadDomains = vi.fn(async (id: string | null) => (id ? (opts.domains ?? ['reddit.com', 'x.com']) : []));
  const enforcer = createEnforcer({
    dnr: fake.dnr,
    extensionOrigin: 'chrome-extension://abc',
    loadDomains,
    now: () => clock,
    allowances: {
      get: async () => allowances,
      set: async (v) => {
        allowances = v;
      },
    },
  });
  return { ...fake, enforcer, loadDomains, advance: (ms: number) => (clock += ms) };
}

const session = (over: { blockMode?: BlockMode; blocklistId?: string | null } = {}): ActiveSession =>
  startSession(
    createIdleSession('a', T0),
    {
      sessionId: 's',
      mode: 'pomodoro',
      deviceId: 'a',
      config: DEFAULT_TIMER_CONFIG,
      blocklistId: 'blocklistId' in over ? (over.blocklistId ?? null) : 'bl1',
      blockMode: over.blockMode ?? 'strict',
      taskId: null,
    },
    T0,
  );

describe('createEnforcer.reconcile', () => {
  it('installs one redirect rule per blocked domain during a running focus phase', async () => {
    const t = setup();
    const state = await t.enforcer.reconcile(session());
    expect(state).toEqual({ enforcing: true, domains: 2 });
    expect(t.rules()).toHaveLength(2);
    expect(t.rules()[0]).toMatchObject({
      action: {
        type: 'redirect',
        redirect: {
          regexSubstitution: 'chrome-extension://abc/blocked.html?domain=reddit.com&mode=strict&url=\\1',
        },
      },
      condition: {
        requestDomains: ['reddit.com'],
        regexFilter: '^(https?://.*)$',
        resourceTypes: ['main_frame'],
      },
    });
  });

  it('replaces rules left over from a previous run instead of stacking them', async () => {
    const t = setup({ stale: [1, 2, 3, 4, 5] });
    await t.enforcer.reconcile(session());
    expect(t.ids().sort()).toEqual([1, 2]);
  });

  it('clears all rules when the session is idle, paused or its phase has ended', async () => {
    const t = setup();
    const running = session();
    await t.enforcer.reconcile(running);
    expect(t.ids()).toHaveLength(2);

    expect(await t.enforcer.reconcile(pauseSession(running, T0 + MIN))).toEqual({ enforcing: false, domains: 0 });
    expect(t.ids()).toEqual([]);

    await t.enforcer.reconcile(running);
    t.advance(26 * MIN);
    await t.enforcer.reconcile(running);
    expect(t.ids()).toEqual([]);

    await t.enforcer.reconcile(createIdleSession('a', T0));
    expect(t.ids()).toEqual([]);
  });

  it('does nothing without a blocklist, with an empty one, or when blocking is off', async () => {
    const none = setup();
    expect((await none.enforcer.reconcile(session({ blocklistId: null }))).enforcing).toBe(false);
    const empty = setup({ domains: [] });
    expect((await empty.enforcer.reconcile(session())).enforcing).toBe(false);
    const off = setup();
    expect((await off.enforcer.reconcile(session({ blockMode: 'off' }))).enforcing).toBe(false);
    expect(off.loadDomains).not.toHaveBeenCalled();
  });
});

describe('createEnforcer.allow (mindful pause)', () => {
  it('lets one blocked domain through for a limited time, then blocks it again', async () => {
    const t = setup();
    const mindful = session({ blockMode: 'mindful' });
    await t.enforcer.reconcile(mindful);

    expect(await t.enforcer.allow(mindful, 'reddit.com', 5 * MIN)).toBe(true);
    const allow = t.rules().find((r) => r.action.type === 'allow');
    const block = t.rules().find((r) => r.action.type === 'redirect' && r.condition.requestDomains[0] === 'reddit.com');
    expect(allow?.condition.requestDomains).toEqual(['reddit.com']);
    expect(allow!.priority).toBeGreaterThan(block!.priority);

    t.advance(6 * MIN);
    await t.enforcer.reconcile(mindful);
    expect(t.rules().some((r) => r.action.type === 'allow')).toBe(false);
  });

  it('never extends access beyond the end of the focus phase', async () => {
    const t = setup();
    const mindful = session({ blockMode: 'mindful' });
    t.advance(24 * MIN);
    await t.enforcer.allow(mindful, 'x.com', 10 * MIN);
    t.advance(2 * MIN);
    await t.enforcer.reconcile(mindful);
    expect(t.ids()).toEqual([]);
  });

  it('refuses in strict mode, for unlisted domains, and outside a blocking phase', async () => {
    const t = setup();
    const strict = session({ blockMode: 'strict' });
    await t.enforcer.reconcile(strict);
    expect(await t.enforcer.allow(strict, 'reddit.com', MIN)).toBe(false);

    const mindful = session({ blockMode: 'mindful' });
    expect(await t.enforcer.allow(mindful, 'example.org', MIN)).toBe(false);
    expect(await t.enforcer.allow(pauseSession(mindful, T0 + MIN), 'reddit.com', MIN)).toBe(false);
  });
});

describe('createEnforcer concurrency', () => {
  it('serializes overlapping reconciles so rule ids never collide and the last session wins', async () => {
    const tick = () => new Promise((resolve) => setTimeout(resolve, 1));
    let rules: DnrRule[] = [];
    const dnr: Dnr = {
      getDynamicRules: async () => {
        await tick();
        return rules.map((r) => ({ id: r.id }));
      },
      updateDynamicRules: async ({ removeRuleIds, addRules }) => {
        await tick();
        const kept = rules.filter((r) => !removeRuleIds.includes(r.id));
        const ids = new Set(kept.map((r) => r.id));
        for (const rule of addRules) {
          if (ids.has(rule.id)) throw new Error(`Rule with id ${rule.id} does not have a unique ID.`);
          ids.add(rule.id);
        }
        rules = [...kept, ...addRules];
      },
    };
    const enforcer = createEnforcer({
      dnr,
      extensionOrigin: 'chrome-extension://abc',
      loadDomains: async (id) => (id === 'bl1' ? ['reddit.com'] : ['x.com', 'youtube.com']),
      now: () => T0,
      allowances: { get: async () => ({}), set: async () => {} },
    });

    const results = await Promise.allSettled([
      enforcer.reconcile(session({ blocklistId: 'bl1' })),
      enforcer.reconcile(session({ blocklistId: 'bl2' })),
    ]);

    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled']);
    expect(rules).toHaveLength(2);
  });
});
