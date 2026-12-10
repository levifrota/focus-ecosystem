import type { BlockMode } from '@focus/core';

export const BLOCK_RULE_BASE = 1;
export const MINDFUL_RULE_BASE = 50_000;
export const ALLOW_RULE_BASE = 100_000;

export interface DnrRule {
  id: number;
  priority: number;
  action: { type: 'redirect'; redirect: { regexSubstitution: string } } | { type: 'allow' };
  condition: { requestDomains: string[]; regexFilter?: string; resourceTypes: string[] };
}

/** `\1` is the captured original address, so the blocked page can send the user back to it. */
export function blockedPageSubstitution(origin: string, domain: string, mode: BlockMode): string {
  return `${origin}/blocked.html?domain=${encodeURIComponent(domain)}&mode=${mode}&url=\\1`;
}

/** `requestDomains` also matches subdomains, so `reddit.com` covers `old.reddit.com`. */
export function buildBlockRules(domains: string[], mode: BlockMode, origin: string, base = BLOCK_RULE_BASE): DnrRule[] {
  return domains.map((domain, i) => ({
    id: base + i,
    priority: 1,
    action: {
      type: 'redirect',
      redirect: { regexSubstitution: blockedPageSubstitution(origin, domain, mode) },
    },
    condition: { requestDomains: [domain], regexFilter: '^(https?://.*)$', resourceTypes: ['main_frame'] },
  }));
}

export function buildAllowRules(domains: string[]): DnrRule[] {
  return domains.map((domain, i) => ({
    id: ALLOW_RULE_BASE + i,
    priority: 2,
    action: { type: 'allow' },
    condition: { requestDomains: [domain], resourceTypes: ['main_frame'] },
  }));
}
