import { describe, expect, it } from 'vitest';
import { compareLocales, flattenMessages } from './check.ts';
import { resolveLocale } from './locale.ts';

describe('resolveLocale', () => {
  it('returns an exact supported match', () => {
    expect(resolveLocale(['pt-BR'])).toBe('pt-BR');
  });

  it('matches by language when the region is not supported', () => {
    expect(resolveLocale(['pt-PT'])).toBe('pt-BR');
    expect(resolveLocale(['en-GB'])).toBe('en');
  });

  it('honours preference order and skips unsupported languages', () => {
    expect(resolveLocale(['fr-FR', 'pt', 'en'])).toBe('pt-BR');
  });

  it('falls back to the default locale', () => {
    expect(resolveLocale(['fr-FR', 'ja'])).toBe('en');
    expect(resolveLocale([])).toBe('en');
  });
});

describe('flattenMessages', () => {
  it('produces dotted keys for nested objects', () => {
    expect(flattenMessages({ a: { b: 'x', c: { d: 'y' } }, e: 'z' })).toEqual({
      'a.b': 'x',
      'a.c.d': 'y',
      e: 'z',
    });
  });
});

describe('compareLocales', () => {
  const base = { timer: { start: 'Start', left: '{minutes} min left' } };

  it('reports no problems for matching locales', () => {
    const other = { timer: { start: 'Iniciar', left: '{minutes} min restantes' } };
    expect(compareLocales(base, other)).toEqual({ missing: [], extra: [], placeholders: [] });
  });

  it('reports missing and extra keys', () => {
    const other = { timer: { start: 'Iniciar', pause: 'Pausar' } };
    expect(compareLocales(base, other)).toEqual({
      missing: ['timer.left'],
      extra: ['timer.pause'],
      placeholders: [],
    });
  });

  it('reports placeholder mismatches', () => {
    const other = { timer: { start: 'Iniciar', left: '{minutos} min restantes' } };
    expect(compareLocales(base, other).placeholders).toEqual(['timer.left']);
  });
});
