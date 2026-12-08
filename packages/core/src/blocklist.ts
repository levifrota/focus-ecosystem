export const MAX_BLOCKED_DOMAINS = 500;

const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/** Reduces a pasted URL or hostname to a bare domain, or null if it is not a valid one. */
export function normalizeDomain(input: string): string | null {
  let host = input.trim().toLowerCase();
  host = host.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  host = host.split(/[/?#]/)[0] ?? '';
  host = host.replace(/:\d+$/, '').replace(/^www\./, '');

  if (host.length === 0 || host.length > 253) return null;
  const labels = host.split('.');
  if (labels.length < 2 || !labels.every((l) => l.length <= 63 && LABEL.test(l))) return null;
  return host;
}

export function parseDomainList(text: string): { domains: string[]; invalid: string[] } {
  const domains = new Set<string>();
  const invalid: string[] = [];
  for (const raw of text.split(/[\n,]+/)) {
    const entry = raw.trim();
    if (!entry) continue;
    const domain = normalizeDomain(entry);
    if (domain) domains.add(domain);
    else invalid.push(entry);
  }
  return { domains: [...domains].slice(0, MAX_BLOCKED_DOMAINS), invalid };
}
