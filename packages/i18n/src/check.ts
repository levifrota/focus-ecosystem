export type Messages = { [key: string]: string | Messages };

export function flattenMessages(messages: Messages, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else Object.assign(out, flattenMessages(value, path));
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort().join(',');

export interface LocaleDiff {
  missing: string[];
  extra: string[];
  placeholders: string[];
}

export function compareLocales(base: Messages, other: Messages): LocaleDiff {
  const a = flattenMessages(base);
  const b = flattenMessages(other);
  return {
    missing: Object.keys(a).filter((k) => !(k in b)),
    extra: Object.keys(b).filter((k) => !(k in a)),
    placeholders: Object.keys(a).filter((k) => k in b && placeholders(a[k]!) !== placeholders(b[k]!)),
  };
}
