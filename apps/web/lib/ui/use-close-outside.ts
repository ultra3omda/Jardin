import { useEffect, type RefObject } from 'react';

/**
 * Closes what is open under a button once the person presses, or moves the keyboard, anywhere
 * outside `ref`: the panel of the bell, the menu of the person, the pages of a domain.
 */
export function useCloseOutside(
  ref: RefObject<HTMLElement>,
  isOpen: boolean,
  close: () => void,
): void {
  useEffect(() => {
    if (!isOpen) return;
    const closeFromOutside = ({ target }: Event) => {
      if (!ref.current?.contains(target as Node)) close();
    };
    document.addEventListener('pointerdown', closeFromOutside);
    // The next stop of Tab may be outside; a press on something without focus is seen above.
    document.addEventListener('focusin', closeFromOutside);
    return () => {
      document.removeEventListener('pointerdown', closeFromOutside);
      document.removeEventListener('focusin', closeFromOutside);
    };
  }, [ref, isOpen, close]);
}
