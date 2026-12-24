'use client';

import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
  type SyntheticEvent,
} from 'react';

import { registerDialog } from '@/lib/ui/open-dialogs';

const FOCUSABLE = ['a[href]', 'button', 'input', 'select', 'textarea', '[tabindex]']
  .map((selector) => `${selector}:not([tabindex="-1"])`)
  .join(',');

/** Focuses the first element that accepts it: disabled and hidden ones refuse. */
function focusFirst(container: HTMLElement | null | undefined): boolean {
  const candidates = Array.from(container?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
  return candidates.some((element) => {
    element.focus();
    return document.activeElement === element;
  });
}

function open(dialog: HTMLDialogElement, focusWithin: HTMLElement | null | undefined): void {
  dialog.showModal();
  if (!focusFirst(focusWithin)) focusFirst(dialog);
}

export interface ModalDialogOptions {
  /** The user, or the browser itself, asks to close: stop rendering the dialog. */
  onClose: () => void;
  /** `false` ignores Escape, a press around the panel and the back gesture of a phone. */
  dismissible?: boolean;
  /** Where to look first for the element that receives the focus; the whole dialog otherwise. */
  focusWithin?: RefObject<HTMLElement>;
}

/**
 * Behaviour shared by everything that opens over the page. Spread the result on a
 * `<dialog>` that fills the screen, with the visible panel inside it, in a component
 * that is mounted only while it is open.
 *
 * `showModal()` puts the dialog above everything and makes the rest of the page inert,
 * so the browser itself keeps Tab and screen readers inside.
 */
export function useModalDialog({ onClose, dismissible = true, focusWithin }: ModalDialogOptions) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressStartedAround = useRef(false);

  // Runs on mount only: parents pass inline `onClose` arrows, and running again on
  // every render would pull the focus back to the first field while the user types.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    open(dialog, focusWithin?.current);
    const forgetDialog = registerDialog(dialog);
    return () => {
      forgetDialog();
      dialog.close();
      opener?.focus({ preventScroll: true });
    };
  }, [focusWithin]);

  const dismiss = () => {
    if (dismissible) onClose();
  };

  return {
    ref,
    onKeyDown: (event: KeyboardEvent<HTMLDialogElement>) => {
      // A list or another dialog inside that used Escape for itself has prevented the default.
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      // Left to the browser, a second Escape closes the dialog without asking.
      event.preventDefault();
      dismiss();
    },
    onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
      // Cancelling the file chooser of a field inside sends the same event, which bubbles.
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      dismiss();
    },
    onClose: (event: SyntheticEvent<HTMLDialogElement>) => {
      const dialog = event.currentTarget;
      const closedByBrowser = event.target === dialog && !dialog.open && dialog.isConnected;
      if (!closedByBrowser) return;
      // At the second press of the back button of a phone, Chrome closes it without asking.
      if (dismissible) onClose();
      else open(dialog, focusWithin?.current);
    },
    onMouseDown: (event: MouseEvent<HTMLDialogElement>) => {
      pressStartedAround.current = event.target === event.currentTarget;
    },
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      // The dialog may be rendered inside a clickable row or card.
      event.stopPropagation();
      // Selecting text and releasing outside the panel also ends with a click on the dialog.
      const pressedAround = pressStartedAround.current && event.target === event.currentTarget;
      if (pressedAround) dismiss();
    },
  };
}
