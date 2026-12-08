import { readFileSync } from 'node:fs';
import { compareLocales, type Messages } from '../src/check.ts';
import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from '../src/locale.ts';

const load = (locale: string): Messages =>
  JSON.parse(readFileSync(new URL(`../src/locales/${locale}.json`, import.meta.url), 'utf8'));

const base = load(DEFAULT_LOCALE);
let failed = false;

for (const locale of SUPPORTED_LOCALES.filter((l) => l !== DEFAULT_LOCALE)) {
  const diff = compareLocales(base, load(locale));
  for (const [kind, keys] of Object.entries(diff)) {
    if (keys.length === 0) continue;
    failed = true;
    console.error(`[${locale}] ${kind}: ${keys.join(', ')}`);
  }
}

if (failed) process.exit(1);
console.log('i18n: all locales match');
