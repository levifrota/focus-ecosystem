import { createI18n } from 'vue-i18n';
import en from './locales/en.json';
import ptBR from './locales/pt-BR.json';
import { DEFAULT_LOCALE, type Locale } from './locale.ts';

export * from './locale.ts';
export { flattenMessages } from './check.ts';
export type { Messages } from './check.ts';
export type MessageSchema = typeof en;

export const messages: Record<Locale, MessageSchema> = { en, 'pt-BR': ptBR };

export function createAppI18n(locale: Locale) {
  return createI18n<[MessageSchema], Locale, false>({
    legacy: false,
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    messages,
    datetimeFormats: {
      en: { time: { hour: '2-digit', minute: '2-digit' }, day: { dateStyle: 'medium' } },
      'pt-BR': { time: { hour: '2-digit', minute: '2-digit' }, day: { dateStyle: 'medium' } },
    },
  });
}
