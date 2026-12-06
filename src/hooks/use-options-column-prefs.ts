"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  defaultOptionsColumnPrefs,
  loadOptionsColumnPrefs,
  saveOptionsColumnPrefs,
  type OptionsColumnPrefs,
} from "@/lib/options-column-prefs";

const CHANGE_EVENT = "stl-options-columns";
const SERVER_PREFS = defaultOptionsColumnPrefs();

let snapshot: OptionsColumnPrefs = SERVER_PREFS;
let hydrated = false;

function readPrefs() {
  snapshot = loadOptionsColumnPrefs();
  hydrated = true;
  return snapshot;
}

function subscribe(onStoreChange: () => void) {
  const onChange = () => {
    readPrefs();
    onStoreChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function getSnapshot() {
  if (!hydrated) return readPrefs();
  return snapshot;
}

export function useOptionsColumnPrefs() {
  const prefs = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_PREFS);
  const setPrefs = useCallback((next: OptionsColumnPrefs) => {
    saveOptionsColumnPrefs(next);
    readPrefs();
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [prefs, setPrefs] as const;
}
