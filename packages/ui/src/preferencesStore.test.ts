import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PREFERENCES_KEY } from './preferences';
import { usePreferencesStore } from './preferencesStore';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-font-scale');
  setActivePinia(createPinia());
});

describe('preferences store', () => {
  it('loads defaults and applies them to the document', () => {
    const store = usePreferencesStore();
    expect(store.prefs.fontScale).toBe('default');
    expect(document.documentElement.dataset.fontScale).toBe('default');
  });

  it('applies and persists updates', () => {
    const store = usePreferencesStore();
    store.update({ theme: 'high-contrast', fontScale: 'xlarge' });
    expect(document.documentElement.dataset.theme).toBe('high-contrast');
    expect(document.documentElement.dataset.fontScale).toBe('xlarge');
    expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY)!)).toMatchObject({
      theme: 'high-contrast',
      fontScale: 'xlarge',
    });
  });

  it('notifies listeners about local changes so they can sync to the profile', () => {
    const store = usePreferencesStore();
    const listener = vi.fn();
    store.onLocalChange(listener);
    store.update({ locale: 'pt-BR' });
    expect(listener).toHaveBeenCalledWith(expect.objectContaining({ locale: 'pt-BR' }));
  });

  it('applies remote preferences without echoing them back', () => {
    const store = usePreferencesStore();
    const listener = vi.fn();
    store.onLocalChange(listener);
    store.hydrate({ theme: 'dark', fontScale: 'bogus', announceEveryMin: 10 });
    expect(store.prefs).toMatchObject({ theme: 'dark', fontScale: 'default', announceEveryMin: 10 });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(listener).not.toHaveBeenCalled();
  });
});
