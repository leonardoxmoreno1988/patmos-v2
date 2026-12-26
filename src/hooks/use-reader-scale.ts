import { useSyncExternalStore } from "react";

const KEY = "patmos:reader-scale";
/** 1 is the stylesheet's own size. */
export const READER_SCALES = [0.9, 1, 1.15, 1.3, 1.45] as const;
export const DEFAULT_SCALE = 1;
const PROPERTY = "--patmos-reader-scale";

/** Applies the saved size before first paint, so server-rendered text doesn't jump on load. */
export const READER_SCALE_INIT_SCRIPT = `try{var s=Number(localStorage.getItem(${JSON.stringify(KEY)}));if(${JSON.stringify(READER_SCALES)}.indexOf(s)>-1)document.documentElement.style.setProperty(${JSON.stringify(PROPERTY)},s)}catch(e){}`;

const isStep = (value: number) => (READER_SCALES as readonly number[]).includes(value);

/** Kept in memory too, so the control still works where storage is unavailable. */
let current: number | null = null;
const listeners = new Set<() => void>();

function read(): number {
  if (current === null) {
    let saved = DEFAULT_SCALE;
    try {
      saved = Number(window.localStorage.getItem(KEY));
    } catch {
      /* storage blocked */
    }
    current = isStep(saved) ? saved : DEFAULT_SCALE;
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function setReaderScale(scale: number) {
  if (!isStep(scale)) return;
  current = scale;
  document.documentElement.style.setProperty(PROPERTY, String(scale));
  try {
    window.localStorage.setItem(KEY, String(scale));
  } catch {
    /* applies until the tab closes */
  }
  for (const listener of listeners) listener();
}

/** The reader's text size; the default on the server and during hydration. */
export const useReaderScale = () => useSyncExternalStore(subscribe, read, () => DEFAULT_SCALE);
