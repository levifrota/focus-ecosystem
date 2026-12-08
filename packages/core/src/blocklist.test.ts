import { describe, expect, it } from 'vitest';
import { normalizeDomain, parseDomainList } from './blocklist';

describe('normalizeDomain', () => {
  it.each([
    ['example.com', 'example.com'],
    ['  Example.COM ', 'example.com'],
    ['https://www.example.com/path?q=1', 'example.com'],
    ['http://sub.example.co.uk:8080/', 'sub.example.co.uk'],
    ['www.reddit.com', 'reddit.com'],
    ['m.youtube.com', 'm.youtube.com'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });

  it.each(['', 'not a domain', 'localhost', '-bad.com', 'a..b.com', 'http://', '*.com', 'exa mple.com'])(
    'rejects %j',
    (input) => {
      expect(normalizeDomain(input)).toBeNull();
    },
  );
});

describe('parseDomainList', () => {
  it('splits on lines and commas, de-duplicates and reports invalid entries', () => {
    const result = parseDomainList('twitter.com\nhttps://www.twitter.com/home, reddit.com\n\nnot valid\n');
    expect(result.domains).toEqual(['twitter.com', 'reddit.com']);
    expect(result.invalid).toEqual(['not valid']);
  });

  it('caps the list size', () => {
    const many = Array.from({ length: 600 }, (_, i) => `site${i}.com`).join('\n');
    expect(parseDomainList(many).domains).toHaveLength(500);
  });
});
