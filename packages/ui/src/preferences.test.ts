import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  PREFERENCES_KEY,
  applyPreferences,
  readStoredPreferences,
  resolveTheme,
  storePreferences,
} from './preferences';

const media = (matches: Record<string, boolean>) => (query: string) =>
  ({ matches: matches[query] ?? false }) as MediaQueryList;

describe('resolveTheme', () => {
  it('returns explicit themes unchanged', () => {
    expect(resolveTheme('tritanopia', media({}))).toBe('tritanopia');
  });

  it('follows the OS for the system theme, preferring high contrast', () => {
    expect(resolveTheme('system', media({}))).toBe('light');
    expect(resolveTheme('system', media({ '(prefers-color-scheme: dark)': true }))).toBe('dark');
    expect(
      resolveTheme(
        'system',
        media({ '(prefers-color-scheme: dark)': true, '(prefers-contrast: more)': true }),
      ),
    ).toBe('high-contrast');
  });
});

describe('applyPreferences', () => {
  it('writes theme, font scale and language onto the root element', () => {
    const root = document.createElement('html');
    applyPreferences(
      root,
      { ...DEFAULT_PREFERENCES, theme: 'dark', fontScale: 'xlarge', locale: 'pt-BR' },
      media({}),
    );
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.fontScale).toBe('xlarge');
    expect(root.lang).toBe('pt-BR');
  });
});

describe('stored preferences', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips through storage', () => {
    const prefs = { ...DEFAULT_PREFERENCES, theme: 'high-contrast' as const, announceEveryMin: 10 };
    storePreferences(localStorage, prefs);
    expect(readStoredPreferences(localStorage)).toEqual(prefs);
  });

  it('falls back to defaults for missing, corrupt or invalid data', () => {
    expect(readStoredPreferences(localStorage)).toEqual(DEFAULT_PREFERENCES);
    localStorage.setItem(PREFERENCES_KEY, '{not json');
    expect(readStoredPreferences(localStorage)).toEqual(DEFAULT_PREFERENCES);
    localStorage.setItem(
      PREFERENCES_KEY,
      JSON.stringify({ theme: 'neon', fontScale: 'huge', locale: 'xx', announceEveryMin: -3 }),
    );
    expect(readStoredPreferences(localStorage)).toEqual(DEFAULT_PREFERENCES);
  });

  it('keeps valid fields when others are invalid', () => {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ theme: 'dark', fontScale: 'huge' }));
    expect(readStoredPreferences(localStorage)).toEqual({ ...DEFAULT_PREFERENCES, theme: 'dark' });
  });
});
