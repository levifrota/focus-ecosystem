import { registerPlugin } from '@capacitor/core';
import type { FocusBlockerPlugin } from './definitions';

export * from './definitions';

export const FocusBlocker = registerPlugin<FocusBlockerPlugin>('FocusBlocker', {
  web: () => import('./web').then((m) => new m.FocusBlockerWeb()),
});
