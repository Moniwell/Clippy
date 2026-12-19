"use client";

import { useSyncExternalStore } from "react";

/** Ephemeral UI state (not persisted): assistant panel, mobile nav. */
interface UIState {
  assistantOpen: boolean;
  mobileNavOpen: boolean;
  assistantDraft: { text: string; autoSend: boolean } | null;
}

let ui: UIState = { assistantOpen: false, mobileNavOpen: false, assistantDraft: null };
const listeners = new Set<() => void>();
const serverSnapshot: UIState = { assistantOpen: false, mobileNavOpen: false, assistantDraft: null };

export function setUI(patch: Partial<UIState>) {
  ui = { ...ui, ...patch };
  listeners.forEach((l) => l());
}

export function useUI() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => ui,
    () => serverSnapshot,
  );
}

/** Opens the assistant panel, optionally sending a prompt straight away. */
export function askClippy(text?: string, autoSend = true) {
  setUI({ assistantOpen: true, assistantDraft: text ? { text, autoSend } : null });
}
