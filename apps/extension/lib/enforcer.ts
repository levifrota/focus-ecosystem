import { shouldBlock, type ActiveSession } from '@focus/core';
import { buildAllowRules, buildBlockRules, type DnrRule } from './rules';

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

  /** Makes the browser's blocking rules match the shared session; safe to call repeatedly. */
  async function reconcileNow(session: ActiveSession): Promise<EnforcementState> {
    const now = deps.now();
    const domains =
      shouldBlock(session, now) && session.blocklistId ? await deps.loadDomains(session.blocklistId) : [];
    if (domains.length === 0) {
      await clear();
      return { enforcing: false, domains: 0 };
    }

    const stored = await deps.allowances.get();
    const active = Object.fromEntries(Object.entries(stored).filter(([, expiresAt]) => expiresAt > now));
    if (Object.keys(active).length !== Object.keys(stored).length) await deps.allowances.set(active);

    const existing = await deps.dnr.getDynamicRules();
    await deps.dnr.updateDynamicRules({
      removeRuleIds: existing.map((r) => r.id),
      addRules: [
        ...buildBlockRules(domains, session.blockMode, deps.extensionOrigin),
        ...buildAllowRules(domains.filter((d) => d in active)),
      ],
    });
    return { enforcing: true, domains: domains.length };
  }

  /** Mindful pause: lets one blocked domain through briefly, never past the end of the focus phase. */
  async function allowNow(session: ActiveSession, domain: string, ms: number): Promise<boolean> {
    if (session.blockMode !== 'mindful' || !shouldBlock(session, deps.now()) || !session.blocklistId) {
      return false;
    }
    const domains = await deps.loadDomains(session.blocklistId);
    if (!domains.includes(domain)) return false;

    const stored = await deps.allowances.get();
    await deps.allowances.set({
      ...stored,
      [domain]: Math.min(deps.now() + ms, session.phaseEndsAt ?? deps.now()),
    });
    await reconcileNow(session);
    return true;
  }

  return {
    reconcile: (session: ActiveSession) => serial(() => reconcileNow(session)),
    allow: (session: ActiveSession, domain: string, ms: number) => serial(() => allowNow(session, domain, ms)),
  };
}
