import { useCallback, useEffect, useState } from "react";

const DEV_MODE_KEY = "rt_dev_mode";
const DEV_MODE_EVENT = "rt-dev-mode-change";

export function getDevMode(): boolean {
  try {
    return localStorage.getItem(DEV_MODE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setDevMode(enabled: boolean): void {
  try {
    localStorage.setItem(DEV_MODE_KEY, enabled ? "true" : "false");
  } catch {
    /* ignore storage failures */
  }
  window.dispatchEvent(new CustomEvent(DEV_MODE_EVENT, { detail: enabled }));
}

export function useDevMode(): [boolean, (enabled: boolean) => void] {
  const [devMode, setState] = useState<boolean>(getDevMode);

  useEffect(() => {
    const onCustom = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail;
      setState(Boolean(detail));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === DEV_MODE_KEY) {
        setState(event.newValue === "true");
      }
    };
    window.addEventListener(DEV_MODE_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(DEV_MODE_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const update = useCallback((enabled: boolean) => {
    setDevMode(enabled);
  }, []);

  return [devMode, update];
}
