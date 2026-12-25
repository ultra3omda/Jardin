import { getMessages } from 'next-intl/server';
import type { ReactNode } from 'react';

import type { Locale } from '@/i18n';

import { pickTexts, type Domain } from './given-texts';
import { MoreTexts } from './more-texts';

interface PageTextsProps {
  /** The one of the address, so that the page can still be built once and for all. */
  locale: Locale;
  domains: Domain[];
  children: ReactNode;
}

/**
 * Gives a public page the texts that its components need in the browser, on top of those of
 * every page. What the server writes itself needs nothing: it has them all.
 */
export async function PageTexts({ locale, domains, children }: PageTextsProps) {
  const messages = await getMessages({ locale });
  return <MoreTexts messages={pickTexts(messages, domains)}>{children}</MoreTexts>;
}
