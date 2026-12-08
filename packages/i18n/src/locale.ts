export const SUPPORTED_LOCALES = ['en', 'pt-BR'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  'pt-BR': 'Português (Brasil)',
};

/** Picks the first supported locale from an ordered preference list (e.g. navigator.languages). */
export function resolveLocale(candidates: readonly string[]): Locale {
  for (const candidate of candidates) {
    const exact = SUPPORTED_LOCALES.find((l) => l.toLowerCase() === candidate.toLowerCase());
    if (exact) return exact;
    const language = candidate.split('-')[0]!.toLowerCase();
    const byLanguage = SUPPORTED_LOCALES.find((l) => l.split('-')[0]!.toLowerCase() === language);
    if (byLanguage) return byLanguage;
  }
  return DEFAULT_LOCALE;
}
