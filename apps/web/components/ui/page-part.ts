'use client';

import { createContext, useContext } from 'react';

const PagePart = createContext(false);

/** Around a part of a page that already has its title: what a tab shows. */
export const PagePartProvider = PagePart.Provider;

/** Whether the page has its title already: the one written here is then that of a part. */
export const useIsPagePart = (): boolean => useContext(PagePart);
