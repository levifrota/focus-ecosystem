import { watch } from 'vue';
import { registerDevice, saveProfile, watchProfile } from '@focus/firebase';
import type { Preferences } from '@focus/ui';
import { usePreferencesStore } from '@focus/ui';
import { db } from '../lib/firebase';
import { getDeviceId, timeZone } from '../lib/device';
import { useAuthStore } from '../stores/auth';

const toProfile = (p: Preferences) => ({
  locale: p.locale,
  timeZone: timeZone(),
  settings: { theme: p.theme, fontScale: p.fontScale, announceEveryMin: p.announceEveryMin },
});

/** Keeps preferences identical across devices: remote profile wins on load, local edits are pushed. */
export function useProfileSync(): void {
  const auth = useAuthStore();
  const prefs = usePreferencesStore();
  let stops: Array<() => void> = [];

  watch(
    () => auth.uid,
    (uid) => {
      stops.forEach((stop) => stop());
      stops = [];
      if (!uid) return;

      const save = (p: Preferences) => void saveProfile(db, uid, toProfile(p)).catch(() => {});
      stops.push(
        watchProfile(db, uid, (profile) => {
          if (profile) prefs.hydrate({ ...profile.settings, locale: profile.locale });
          else save(prefs.prefs);
        }),
        prefs.onLocalChange(save),
      );
      void registerDevice(db, uid, {
        id: getDeviceId(),
        type: 'web',
        name: 'Web browser',
        enforcing: false,
      }).catch(() => {});
    },
    { immediate: true },
  );
}
