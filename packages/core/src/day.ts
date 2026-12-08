/** Calendar day (yyyy-mm-dd) of an instant in the user's time zone; used as stats and habit-log ids. */
export function dayKey(epochMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(epochMs);
}
