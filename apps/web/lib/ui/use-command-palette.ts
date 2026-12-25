'use client';

import { useEffect, useState } from 'react';

import { useOpenDialogs } from './open-dialogs';

/** Whether the search is open, with its shortcut: Ctrl+K, or ⌘K on a Mac, opens and closes it. */
export function useCommandPalette() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A browser that fills in a form sends key events without a key.
      if (!(event.metaKey || event.ctrlKey) || event.key?.toLowerCase() !== 'k') return;
      event.preventDefault();
      // From a form that is open, going to another page would lose what was typed.
      const isOverSomething = useOpenDialogs.getState().dialogs.length > 0;
      setOpen((isOpen) => !isOpen && !isOverSomething);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return { open, setOpen };
}
