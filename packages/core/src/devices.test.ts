import { describe, expect, it } from 'vitest';
import { countEnforcingDevices } from './devices';

const HOUR = 3_600_000;
const now = 1_700_000_000_000;

describe('countEnforcingDevices', () => {
  it('counts devices that report blocking', () => {
    const devices = [
      { enforcing: true, lastSeenAt: now - HOUR },
      { enforcing: false, lastSeenAt: now - HOUR },
      { enforcing: true, lastSeenAt: now },
    ];
    expect(countEnforcingDevices(devices, now)).toBe(2);
  });

  it('ignores stale records left behind by devices that went offline mid-session', () => {
    expect(countEnforcingDevices([{ enforcing: true, lastSeenAt: now - 48 * HOUR }], now)).toBe(0);
  });

  it('is zero without devices', () => {
    expect(countEnforcingDevices([], now)).toBe(0);
  });
});
