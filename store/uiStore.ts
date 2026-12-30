"use client";

import { create } from "zustand";

interface UIStore {
  toast: { text: string; key: number } | null;
  showToast: (text: string) => void;
  clearToast: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  toast: null,
  showToast: (text) => set({ toast: { text, key: Date.now() } }),
  clearToast: () => set({ toast: null }),
}));

/** Voting, saving and posting need an account; send people to the login page. */
export function goToLogin() {
  window.location.hash = "#/login";
}
