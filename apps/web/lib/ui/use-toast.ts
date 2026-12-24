'use client';

import { useId } from 'react';
import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
  /** What was being done. Once that succeeds, its failure is no longer news. */
  about: string;
}

/** Time a confirmation stays on screen. A failure stays until it is closed. */
export const TOAST_DURATION_MS = 6000;

/** Beyond that they would cover the page they talk about. */
export const MAX_TOASTS = 4;

interface ToastStore {
  toasts: Toast[];
  push: (message: string, variant: ToastVariant, about?: string) => void;
  dismiss: (id: string) => void;
  clear: () => void;
}

let counter = 0;
function nextId(): string {
  counter += 1;
  return `toast-${counter}-${Date.now()}`;
}

/** What is left on screen when `next` arrives. */
function keptBeside(next: Toast, shown: Toast[]): Toast[] {
  return shown.filter((toast) => {
    const isRepeated = toast.message === next.message && toast.variant === next.variant;
    const isOvercome =
      next.variant === 'success' && toast.variant === 'error' && toast.about === next.about;
    return !isRepeated && !isOvercome;
  });
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (message, variant, about = '') => {
    const next: Toast = { id: nextId(), message, variant, about };
    set(({ toasts }) => ({ toasts: [...keptBeside(next, toasts), next].slice(-MAX_TOASTS) }));
  },
  dismiss: (id) => set(({ toasts }) => ({ toasts: toasts.filter((toast) => toast.id !== id) })),
  clear: () => set({ toasts: [] }),
}));

export interface ToastApi {
  success: (message: string, about?: string) => void;
  error: (message: string, about?: string) => void;
  info: (message: string) => void;
}

/**
 * Tells how an action ended. A success takes away the failure of the same
 * component; one that acts on several things in a row says each time what the
 * message is `about`, or the failure of the first would leave unread.
 */
export function useToast(): ToastApi {
  const push = useToastStore((s) => s.push);
  const component = useId();
  return {
    success: (message, about = '') => push(message, 'success', component + about),
    error: (message, about = '') => push(message, 'error', component + about),
    info: (message) => push(message, 'info'),
  };
}
