import { Capacitor } from '@capacitor/core';

/** True inside the Android app; browsers and the extension cannot block apps. */
export const isNative = (): boolean => Capacitor.isNativePlatform();
