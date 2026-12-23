'use client';

import { create } from 'zustand';

export type ToastVariant = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  message: string;
  variant: ToastVariant;
}

/** Time a confirmation stays on screen. A failure stays until it is closed. */
export const TOAST_DURATION_MS = 6000;

/** Beyond that they would cover the page they talk about. */
export const MAX_TOASTS = 4;

interface ToastStore {
  toasts: Toast[];
  push: (message: string, variant: ToastVariant) => void;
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
    const isOvercome = next.variant === 'success' && toast.variant === 'error';
    return !isRepeated && !isOvercome;
  });
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (message, variant) => {
    const next: Toast = { id: nextId(), message, variant };
    set(({ toasts }) => ({ toasts: [...keptBeside(next, toasts), next].slice(-MAX_TOASTS) }));
  },
  dismiss: (id) => set(({ toasts }) => ({ toasts: toasts.filter((toast) => toast.id !== id) })),
  clear: () => set({ toasts: [] }),
}));

export interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

export function useToast(): ToastApi {
  const push = useToastStore((s) => s.push);
  return {
    success: (message) => push(message, 'success'),
    error: (message) => push(message, 'error'),
    info: (message) => push(message, 'info'),
  };
}
