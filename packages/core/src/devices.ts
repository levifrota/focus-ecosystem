export interface DeviceRecord {
  enforcing: boolean;
  lastSeenAt: number;
}

const MAX_AGE_MS = 36 * 60 * 60_000;

/** Devices currently blocking; records older than a day and a half are leftovers from devices that vanished. */
export function countEnforcingDevices(devices: readonly DeviceRecord[], nowMs: number): number {
  return devices.filter((d) => d.enforcing && nowMs - d.lastSeenAt <= MAX_AGE_MS).length;
}
