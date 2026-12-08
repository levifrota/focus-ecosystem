const KEY = 'focus.deviceId';

/** Stable per-browser id so the session document can tell which device made a change. */
export function getDeviceId(): string {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
}

export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
