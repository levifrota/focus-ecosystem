const MARKER = '&url=';

/**
 * Address to resume after the mindful pause. The parameter is user-controllable, so it is only
 * honoured for http(s) addresses on the blocked domain; anything else falls back to the domain root.
 */
export function returnUrl(blockedPageUrl: string, domain: string): string {
  const fallback = `https://${domain}/`;
  const at = blockedPageUrl.indexOf(MARKER);
  if (at === -1) return fallback;

  try {
    const target = new URL(blockedPageUrl.slice(at + MARKER.length));
    const onDomain = target.hostname === domain || target.hostname.endsWith(`.${domain}`);
    return (target.protocol === 'https:' || target.protocol === 'http:') && onDomain ? target.href : fallback;
  } catch {
    return fallback;
  }
}
