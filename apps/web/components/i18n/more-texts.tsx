'use client';

import { NextIntlClientProvider, useLocale, useMessages, type Messages } from 'next-intl';
import { useMemo, type ReactNode } from 'react';

interface MoreTextsProps {
  messages: Partial<Messages>;
  children: ReactNode;
}

/** Adds texts to those the page already has: a provider on its own would replace them. */
export function MoreTexts({ messages, children }: MoreTextsProps) {
  const locale = useLocale();
  const given = useMessages();
  const all = useMemo(() => ({ ...given, ...messages }), [given, messages]);

  return (
    <NextIntlClientProvider locale={locale} messages={all}>
      {children}
    </NextIntlClientProvider>
  );
}
