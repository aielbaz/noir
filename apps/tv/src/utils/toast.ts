import {useSyncExternalStore} from "react";

// A short confirmation at the foot of the screen, for actions that change little that can be seen.
export type Toast = {id: number; text: string};

const SHOW_MS = 2200;
let current: Toast | null = null;
let timer = 0;
let id = 0;
const listeners = new Set<() => void>();

function set(next: Toast | null) {
  current = next;
  listeners.forEach(l => l());
}

export function showToast(text: string) {
  window.clearTimeout(timer);
  set({id: ++id, text});
  timer = window.setTimeout(() => set(null), SHOW_MS);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useToast = () => useSyncExternalStore(subscribe, () => current);
