import { describe, expect, it } from 'vitest';
import { formatClock } from './format';

describe('formatClock', () => {
  it('formats minutes and seconds', () => {
    expect(formatClock(25 * 60_000)).toBe('25:00');
    expect(formatClock(5 * 60_000 + 3_000)).toBe('5:03');
  });

  it('rounds partial seconds up so the display never shows 0:00 while time remains', () => {
    expect(formatClock(500)).toBe('0:01');
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(-10)).toBe('0:00');
  });

  it('adds hours for long sessions', () => {
    expect(formatClock(90 * 60_000)).toBe('1:30:00');
    expect(formatClock(3_600_000 + 5_000)).toBe('1:00:05');
  });
});
