import { useSyncExternalStore } from "react";

/** One pop. A new `id` per call, so the host restarts the animation. */
export interface CloseBurst {
  id: number;
  x: number;
  y: number;
}

let current: CloseBurst | null = null;
let nextId = 0;
const listeners = new Set<() => void>();

const emit = () => {
  for (const listener of listeners) {
    listener();
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * Small confetti pop at `x`, `y` in window points. It outlives the story
 * screen: `RecapCloseConfettiHost` draws it over the screen below.
 */
export const celebrateRecapClose = (point: { x: number; y: number }) => {
  nextId += 1;
  current = { id: nextId, ...point };
  emit();
};

/** Clears burst `id` once it played; a newer burst stays. */
export const endRecapCloseBurst = (id: number) => {
  if (current?.id === id) {
    current = null;
    emit();
  }
};

/** The pop playing now, or `null`. One at a time: a new one replaces it. */
export const useRecapCloseBurst = () =>
  useSyncExternalStore(subscribe, () => current);
