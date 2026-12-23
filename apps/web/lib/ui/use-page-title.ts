'use client';

import { useEffect } from 'react';

import { keepInHead } from './keep-in-head';

/**
 * Names the browser tab after the page; without a name, leaves the general title. The pages
 * of the back-office are client components, which cannot export `metadata`.
 */
export function usePageTitle(title: string | undefined): void {
  useEffect(() => {
    if (!title) return;
    return keepInHead(() => {
      if (document.title !== title) document.title = title;
    });
  }, [title]);
}
