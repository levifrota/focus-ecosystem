import { describe, expect, it } from 'vitest';
import { EMPTY_STANDING, weakensStanding, type StandingBlock } from './standing';

const lock = { scope: 'list' as const, salt: 's', hash: 'h', iterations: 1000 };
const standing = (over: Partial<StandingBlock> = {}): StandingBlock => ({
  ...EMPTY_STANDING,
  domains: ['reddit.com', 'x.com'],
  mode: 'strict',
  lock,
  ...over,
});

describe('weakensStanding', () => {
  it('lets anything through while no password protects it', () => {
    const open = standing({ lock: null });
    expect(weakensStanding(open, standing({ lock: null, domains: [] }))).toBe(false);
    expect(weakensStanding(open, standing({ lock: null, mode: 'mindful' }))).toBe(false);
  });

  it('treats removing a site as weaker', () => {
    expect(weakensStanding(standing(), standing({ domains: ['reddit.com'] }))).toBe(true);
    expect(weakensStanding(standing(), standing({ domains: [] }))).toBe(true);
  });

  it('allows adding sites and keeping the same ones in any order', () => {
    expect(weakensStanding(standing(), standing({ domains: ['x.com', 'reddit.com', 'youtube.com'] }))).toBe(false);
  });

  it('treats strict to mindful as weaker but mindful to strict as stronger', () => {
    expect(weakensStanding(standing(), standing({ mode: 'mindful' }))).toBe(true);
    expect(weakensStanding(standing({ mode: 'mindful' }), standing({ mode: 'strict' }))).toBe(false);
  });

  it('treats changing or removing the password as weaker, but setting a first one as fine', () => {
    expect(weakensStanding(standing(), standing({ lock: null }))).toBe(true);
    expect(weakensStanding(standing(), standing({ lock: { ...lock, hash: 'other' } }))).toBe(true);
    expect(weakensStanding(standing({ lock: null }), standing())).toBe(false);
  });
});
