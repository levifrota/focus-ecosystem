import { onScopeDispose, shallowRef, watch } from 'vue';
import { removeItem, saveItem, watchCollection, type WithId } from '@focus/firebase';
import { db } from '../lib/firebase';
import { useAuthStore } from '../stores/auth';

/** Live list of one of the signed-in user's collections, with save/remove bound to the same account. */
export function useUserCollection<T extends object>(name: string, orderField: string) {
  const auth = useAuthStore();
  const items = shallowRef<WithId<T>[]>([]);
  const loading = shallowRef(true);
  let stop: (() => void) | undefined;

  watch(
    () => auth.uid,
    (uid) => {
      stop?.();
      stop = undefined;
      items.value = [];
      if (!uid) return;
      loading.value = true;
      stop = watchCollection<T>(db, uid, name, orderField, (next) => {
        items.value = next;
        loading.value = false;
      });
    },
    { immediate: true },
  );
  onScopeDispose(() => stop?.());

  return {
    items,
    loading,
    // Items read from the list carry their `id`, which must never be written back as a field.
    save: (id: string, data: T) => {
      const { id: _ignored, ...fields } = data as T & { id?: string };
      return saveItem(db, auth.uid!, `${name}/${id}`, fields);
    },
    remove: (id: string) => removeItem(db, auth.uid!, `${name}/${id}`),
  };
}
