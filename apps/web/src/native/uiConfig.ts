import type { UiConfig } from '@focus/capacitor-focus-blocker';
import { flattenMessages, messages } from '@focus/i18n';
import { resolveTheme, type Preferences } from '@focus/ui';
import { FONT_SCALES, THEMES } from '@focus/ui-tokens';

/** Native block-screen settings derived from the user's preferences; strings keep their `{placeholders}`. */
export function buildUiConfig(prefs: Preferences, matchMedia: (query: string) => MediaQueryList): UiConfig {
  const palette = THEMES[resolveTheme(prefs.theme, matchMedia)];
  return {
    strings: flattenMessages(messages[prefs.locale].native),
    theme: {
      surface: palette.surface,
      onSurface: palette.onSurface,
      onSurfaceMuted: palette.onSurfaceMuted,
      accent: palette.accent,
      onAccent: palette.onAccent,
      border: palette.border,
    },
    fontScale: FONT_SCALES[prefs.fontScale] / 100,
  };
}
