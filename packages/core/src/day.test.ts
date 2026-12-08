import { describe, expect, it } from 'vitest';
import { dayKey } from './day';

describe('dayKey', () => {
  it('formats the calendar day in the given time zone', () => {
    const t = Date.UTC(2026, 11, 8, 2, 0);
    expect(dayKey(t, 'UTC')).toBe('2026-12-08');
    expect(dayKey(t, 'America/Sao_Paulo')).toBe('2026-12-07');
    expect(dayKey(t, 'Asia/Tokyo')).toBe('2026-12-08');
  });
});
