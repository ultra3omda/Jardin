'use client';

import { createContext, useContext, type ReactNode } from 'react';

const PageSign = createContext<ReactNode>(null);

/** Around the pages of the back-office: the sign of the domain that is read. */
export const PageSignProvider = PageSign.Provider;

/** What stands before the title of the page; nothing outside the back-office. */
export const usePageSign = (): ReactNode => useContext(PageSign);
