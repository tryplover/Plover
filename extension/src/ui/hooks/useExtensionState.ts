import { useCallback, useEffect, useRef, useState } from "react";
import { browser } from "wxt/browser";
import {
  DEFAULT_LOCAL,
  DEFAULT_SETTINGS,
  getSettings,
  isStateChange,
  loadLocalState,
} from "@/shared/storage";
import type { LocalState, Settings } from "@/shared/types";
import { applyTheme } from "@/ui/theme";

interface ExtensionState {
  settings: Settings;
  local: LocalState;
  now: number;
  ready: boolean;
}

function useRefreshOnChange(
  onLoaded: (settings: Settings, local: LocalState) => void,
  onReady: () => void,
): void {
  const loadSeq = useRef(0);
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      const seq = ++loadSeq.current;
      Promise.all([getSettings(), loadLocalState()])
        .then(([loadedSettings, loadedLocal]) => {
          if (!alive || seq !== loadSeq.current) return;
          onLoaded(loadedSettings, loadedLocal);
        })
        .catch((error: unknown) => {
          console.error("Plover could not read its state", error);
        })
        .finally(() => {
          if (alive && seq === loadSeq.current) onReady();
        });
    };
    const refreshOnChange = (
      changes: Record<string, unknown>,
      area: string,
    ) => {
      if (isStateChange(changes, area)) refresh();
    };
    refresh();
    browser.storage.onChanged.addListener(refreshOnChange);
    return () => {
      alive = false;
      browser.storage.onChanged.removeListener(refreshOnChange);
    };
  }, [onLoaded, onReady]);
}

export function useExtensionState(): ExtensionState {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [local, setLocalState] = useState<LocalState>(DEFAULT_LOCAL);
  const [now, setNow] = useState(() => Date.now());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const onLoaded = useCallback(
    (loadedSettings: Settings, loadedLocal: LocalState) => {
      setSettings(loadedSettings);
      setLocalState(loadedLocal);
    },
    [],
  );
  const onReady = useCallback(() => setReady(true), []);
  useRefreshOnChange(onLoaded, onReady);

  useEffect(() => {
    if (ready) applyTheme(settings.theme);
  }, [ready, settings.theme]);

  return { settings, local, now, ready };
}
