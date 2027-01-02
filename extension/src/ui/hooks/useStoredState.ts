import { useEffect, useState } from "react";
import {
  DEFAULT_LOCAL,
  DEFAULT_SETTINGS,
  applyStateChanges,
  getSettings,
  isStateChange,
  loadLocalState,
  trackSettings,
  type StorageChanges,
  type StoredState,
} from "@/shared/storage";
import { browser } from "wxt/browser";
import { applyTheme } from "@/ui/theme";

const DEFAULT_STATE: StoredState = {
  settings: DEFAULT_SETTINGS,
  local: DEFAULT_LOCAL,
};

async function loadState(): Promise<StoredState> {
  const [settings, local] = await Promise.all([
    getSettings(),
    loadLocalState(),
  ]);
  return { settings, local };
}

function followStoredState(
  update: (next: (current: StoredState) => StoredState) => void,
  onReady: () => void,
): () => void {
  let latestLoad = 0;
  let isLoaded = false;

  async function load() {
    const thisLoad = ++latestLoad;
    try {
      const state = await loadState();
      if (thisLoad !== latestLoad) return;
      isLoaded = true;
      update(() => state);
    } catch (error) {
      console.error("Plover could not read its state", error);
    }
    if (thisLoad === latestLoad) onReady();
  }

  function onChanged(changes: StorageChanges, area: string) {
    if (!isStateChange(changes, area)) return;
    // A change that lands during the first read may be missing from it, so read again.
    if (isLoaded) update((state) => applyStateChanges(state, changes, area));
    else void load();
  }

  void load();
  browser.storage.onChanged.addListener(onChanged);
  return () => {
    latestLoad = -1;
    browser.storage.onChanged.removeListener(onChanged);
  };
}

const ignoreUpdate = () => undefined;

export function useStoredState(
  onUpdate: () => void = ignoreUpdate,
): StoredState & { ready: boolean } {
  const [state, setState] = useState(DEFAULT_STATE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const update: typeof setState = (next) => {
      setState(next);
      onUpdate();
    };
    return followStoredState(update, () => setReady(true));
  }, [onUpdate]);
  useEffect(() => trackSettings(), []);

  const { theme } = state.settings;
  useEffect(() => {
    if (ready) applyTheme(theme);
  }, [ready, theme]);

  return { ...state, ready };
}
