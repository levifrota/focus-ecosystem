import { FONT_SCALES, THEME_IDS, type FontScale, type ThemeId } from '@focus/ui-tokens';
import { SUPPORTED_LOCALES, resolveLocale, type Locale } from '@focus/i18n';

export interface Preferences {
  theme: ThemeId | 'system';
  fontScale: FontScale;
  locale: Locale;
  /** Minutes between screen reader timer announcements; 0 announces only start, pause and end. */
  announceEveryMin: number;
}

export const PREFERENCES_KEY = 'focus.preferences';

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  fontScale: 'default',
  locale: 'en',
  announceEveryMin: 5,
};

type MatchMedia = (query: string) => MediaQueryList;

export function resolveTheme(theme: Preferences['theme'], matchMedia: MatchMedia): ThemeId {
  if (theme !== 'system') return theme;
  if (matchMedia('(prefers-contrast: more)').matches) return 'high-contrast';
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Some embedded WebViews and test DOMs lack matchMedia; treat that as "no preference".
const browserMatchMedia: MatchMedia = (query) =>
  typeof window.matchMedia === 'function'
    ? window.matchMedia(query)
    : ({ matches: false } as MediaQueryList);

export function applyPreferences(
  root: HTMLElement,
  prefs: Preferences,
  matchMedia: MatchMedia = browserMatchMedia,
): void {
  root.dataset.theme = resolveTheme(prefs.theme, matchMedia);
  root.dataset.fontScale = prefs.fontScale;
  root.lang = prefs.locale;
}

const isTheme = (v: unknown): v is Preferences['theme'] =>
  v === 'system' || THEME_IDS.includes(v as ThemeId);
const isFontScale = (v: unknown): v is FontScale => typeof v === 'string' && v in FONT_SCALES;
const isLocale = (v: unknown): v is Locale => SUPPORTED_LOCALES.includes(v as Locale);
const isAnnounce = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 120;

/** Field-by-field validation so a corrupt or outdated entry never breaks startup. */
export function parsePreferences(
  raw: unknown,
  languages: readonly string[] = [],
): Preferences {
  const data = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    theme: isTheme(data.theme) ? data.theme : DEFAULT_PREFERENCES.theme,
    fontScale: isFontScale(data.fontScale) ? data.fontScale : DEFAULT_PREFERENCES.fontScale,
    locale: isLocale(data.locale) ? data.locale : resolveLocale(languages),
    announceEveryMin: isAnnounce(data.announceEveryMin)
      ? data.announceEveryMin
      : DEFAULT_PREFERENCES.announceEveryMin,
  };
}

export function readStoredPreferences(
  store: Pick<Storage, 'getItem'>,
  languages: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages,
): Preferences {
  let raw: unknown;
  try {
    raw = JSON.parse(store.getItem(PREFERENCES_KEY) ?? 'null');
  } catch {
    raw = null;
  }
  return parsePreferences(raw, languages);
}

export function storePreferences(store: Pick<Storage, 'setItem'>, prefs: Preferences): void {
  store.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
}
