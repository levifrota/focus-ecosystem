import { shouldBlock, type ActiveSession, type StandingBlock } from '@focus/core';
import { MINDFUL_RULE_BASE, buildAllowRules, buildBlockRules, type DnrRule } from './rules';

export interface Dnr {
  getDynamicRules(): Promise<Array<{ id: number }>>;
  updateDynamicRules(options: { removeRuleIds: number[]; addRules: DnrRule[] }): Promise<void>;
}

export interface EnforcerDeps {
  dnr: Dnr;
  /** e.g. `chrome-extension://<id>`; the blocked page is served from it. */
  extensionOrigin: string;
  loadDomains(blocklistId: string): Promise<string[]>;
  now(): number;
  /** Domains temporarily let through by the mindful pause, mapped to their expiry time. */
  allowances: {
    get(): Promise<Record<string, number>>;
    set(value: Record<string, number>): Promise<void>;
  };
}

export interface EnforcementState {
  enforcing: boolean;
  domains: number;
}

export function createEnforcer(deps: EnforcerDeps) {
  // The rule API is read-then-write, so overlapping updates would collide on rule ids.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task, task);
    queue = run.catch(() => {});
    return run;
  };

  async function clear(): Promise<void> {
    const existing = await deps.dnr.getDynamicRules();
    if (existing.length === 0) return;
    await deps.dnr.updateDynamicRules({ removeRuleIds: existing.map((r) => r.id), addRules: [] });
  }

  interface Plan {
    strict: string[];
    /** Mindful sites mapped to the time their pass may not outlive (the focus phase end), or null for none. */
    mindful: Map<string, number | null>;
  }

  /** Session sites and the always-on standing sites combined; strict wins when a site is in both. */
  async function plan(session: ActiveSession, standing: StandingBlock | null, now: number): Promise<Plan> {
    const strict = new Set<string>();
    const mindful = new Map<string, number | null>();
    if (shouldBlock(session, now) && session.blocklistId) {
      for (const domain of await deps.loadDomains(session.blocklistId)) {
        if (session.blockMode === 'mindful') mindful.set(domain, session.phaseEndsAt);
        else strict.add(domain);
      }
    }
    for (const domain of standing?.domains ?? []) {
      if (standing!.mode === 'strict') {
        strict.add(domain);
        mindful.delete(domain);
      } else if (!strict.has(domain) && !mindful.has(domain)) {
        mindful.set(domain, null);
      }
    }
    return { strict: [...strict], mindful };
  }

  /** Makes the browser's blocking rules match the shared session and standing block; safe to call repeatedly. */
  async function reconcileNow(session: ActiveSession, standing: StandingBlock | null): Promise<EnforcementState> {
    const now = deps.now();
    const { strict, mindful } = await plan(session, standing, now);
    const total = strict.length + mindful.size;
    if (total === 0) {
      await clear();
      return { enforcing: false, domains: 0 };
    }

    const stored = await deps.allowances.get();
    const active = Object.fromEntries(Object.entries(stored).filter(([, expiresAt]) => expiresAt > now));
    if (Object.keys(active).length !== Object.keys(stored).length) await deps.allowances.set(active);

    const mindfulDomains = [...mindful.keys()];
    const existing = await deps.dnr.getDynamicRules();
    await deps.dnr.updateDynamicRules({
      removeRuleIds: existing.map((r) => r.id),
      addRules: [
        ...buildBlockRules(strict, 'strict', deps.extensionOrigin),
        ...buildBlockRules(mindfulDomains, 'mindful', deps.extensionOrigin, MINDFUL_RULE_BASE),
        ...buildAllowRules(mindfulDomains.filter((d) => d in active)),
      ],
    });
    return { enforcing: true, domains: total };
  }

  /** Mindful pause: lets one blocked site through briefly, never past the end of the focus phase it belongs to. */
  async function allowNow(
    session: ActiveSession,
    domain: string,
    ms: number,
    standing: StandingBlock | null,
  ): Promise<boolean> {
    const now = deps.now();
    const { mindful } = await plan(session, standing, now);
    if (!mindful.has(domain)) return false;

    const cap = mindful.get(domain);
    const stored = await deps.allowances.get();
    await deps.allowances.set({ ...stored, [domain]: cap == null ? now + ms : Math.min(now + ms, cap) });
    await reconcileNow(session, standing);
    return true;
  }

  return {
    reconcile: (session: ActiveSession, standing: StandingBlock | null = null) =>
      serial(() => reconcileNow(session, standing)),
    allow: (session: ActiveSession, domain: string, ms: number, standing: StandingBlock | null = null) =>
      serial(() => allowNow(session, domain, ms, standing)),
  };
}
