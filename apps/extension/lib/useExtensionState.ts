import { browser } from 'wxt/browser';
import { onScopeDispose, shallowRef } from 'vue';
import { EMPTY_STATE, STATE_KEY, type ExtensionState, type Request, type Response } from './messages';

/** Live view of the state the background worker publishes to extension storage. */
export function useExtensionState() {
  const state = shallowRef<ExtensionState>(EMPTY_STATE);

  void browser.storage.local.get(STATE_KEY).then((stored) => {
    if (stored[STATE_KEY]) state.value = stored[STATE_KEY] as ExtensionState;
  });

  const onChanged = (changes: Record<string, { newValue?: unknown }>, area: string) => {
    if (area === 'local' && changes[STATE_KEY]?.newValue) {
      state.value = changes[STATE_KEY].newValue as ExtensionState;
    }
  };
  browser.storage.onChanged.addListener(onChanged);
  onScopeDispose(() => browser.storage.onChanged.removeListener(onChanged));

  return state;
}

export async function send(request: Request): Promise<Response> {
  try {
    return (await browser.runtime.sendMessage(request)) as Response;
  } catch {
    return { ok: false, reason: 'offline' };
  }
}
