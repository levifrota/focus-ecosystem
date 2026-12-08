import { describe, expect, it } from 'vitest';
import { returnUrl } from './returnUrl';

describe('returnUrl', () => {
  const page = (rest: string) => `chrome-extension://abc/blocked.html?domain=reddit.com&mode=mindful&url=${rest}`;

  it('returns the original address, including its own query and fragment', () => {
    expect(returnUrl(page('https://www.reddit.com/r/vue?sort=new&t=day#top'), 'reddit.com')).toBe(
      'https://www.reddit.com/r/vue?sort=new&t=day#top',
    );
  });

  it('accepts the blocked domain itself and its subdomains over http or https', () => {
    expect(returnUrl(page('http://reddit.com/'), 'reddit.com')).toBe('http://reddit.com/');
    expect(returnUrl(page('https://old.reddit.com/'), 'reddit.com')).toBe('https://old.reddit.com/');
  });

  it('never navigates to another site, even when the parameter is tampered with', () => {
    expect(returnUrl(page('https://evil.com/'), 'reddit.com')).toBe('https://reddit.com/');
    expect(returnUrl(page('https://reddit.com.evil.com/'), 'reddit.com')).toBe('https://reddit.com/');
    expect(returnUrl(page('javascript:alert(1)'), 'reddit.com')).toBe('https://reddit.com/');
    expect(returnUrl(page('chrome://settings'), 'reddit.com')).toBe('https://reddit.com/');
  });

  it('falls back to the domain root when there is no original address', () => {
    expect(returnUrl('chrome-extension://abc/blocked.html?domain=reddit.com&mode=mindful', 'reddit.com')).toBe(
      'https://reddit.com/',
    );
  });
});
