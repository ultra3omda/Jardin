'use client';

import { useEffect, useId } from 'react';

import { holdUnsaved } from './unsaved-work';

/**
 * To call with `true` while the page holds something that is not saved. The browser then asks
 * before the tab is closed or loaded again, and the site before it shows another page.
 *
 * `isSaving` tells that it is on its way: whoever leaves then only has to wait for it.
 */
export function useUnsavedChanges(isDirty: boolean, isSaving = false): void {
  const id = useId();

  useEffect(() => {
    if (!isDirty) return undefined;
    holdUnsaved(id, isSaving ? 'saving' : 'typed');
    return () => holdUnsaved(id, null);
  }, [id, isDirty, isSaving]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const askBeforeClosing = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', askBeforeClosing);
    return () => window.removeEventListener('beforeunload', askBeforeClosing);
  }, [isDirty]);
}
