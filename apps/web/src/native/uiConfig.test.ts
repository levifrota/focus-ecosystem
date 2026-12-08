import { describe, expect, it } from 'vitest';
import { THEMES } from '@focus/ui-tokens';
import { DEFAULT_PREFERENCES } from '@focus/ui';
import { buildUiConfig } from './uiConfig';

const noPreference = () => ({ matches: false }) as MediaQueryList;

describe('buildUiConfig', () => {
  it('uses the colors of the selected theme', () => {
    const config = buildUiConfig({ ...DEFAULT_PREFERENCES, theme: 'high-contrast' }, noPreference);
    expect(config.theme).toEqual({
      surface: THEMES['high-contrast'].surface,
      onSurface: THEMES['high-contrast'].onSurface,
      onSurfaceMuted: THEMES['high-contrast'].onSurfaceMuted,
      accent: THEMES['high-contrast'].accent,
      onAccent: THEMES['high-contrast'].onAccent,
      border: THEMES['high-contrast'].border,
    });
  });

  it('resolves the system theme from the OS preference', () => {
    const dark = (query: string) => ({ matches: query === '(prefers-color-scheme: dark)' }) as MediaQueryList;
    expect(buildUiConfig({ ...DEFAULT_PREFERENCES, theme: 'system' }, dark).theme.surface).toBe(THEMES.dark.surface);
    expect(buildUiConfig({ ...DEFAULT_PREFERENCES, theme: 'system' }, noPreference).theme.surface).toBe(
      THEMES.light.surface,
    );
  });

  it('turns the text size choice into a multiplier', () => {
    expect(buildUiConfig({ ...DEFAULT_PREFERENCES, fontScale: 'xlarge' }, noPreference).fontScale).toBe(1.5);
    expect(buildUiConfig({ ...DEFAULT_PREFERENCES, fontScale: 'small' }, noPreference).fontScale).toBe(0.875);
  });

  it('sends the native strings of the chosen language with their placeholders intact', () => {
    const en = buildUiConfig({ ...DEFAULT_PREFERENCES, locale: 'en' }, noPreference).strings;
    const pt = buildUiConfig({ ...DEFAULT_PREFERENCES, locale: 'pt-BR' }, noPreference).strings;
    expect(en['block.title']).toBe('Blocked during focus');
    expect(en['block.body']).toContain('{app}');
    expect(pt['mindful.wait']).toContain('{seconds}');
    expect(pt['block.title']).not.toBe(en['block.title']);
  });
});
