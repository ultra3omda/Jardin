import type { ReactNode } from 'react';

import { PageTexts } from '@/components/i18n/page-texts';
import type { Locale } from '@/i18n';

interface LoginLayoutProps {
  children: ReactNode;
  params: { locale: Locale };
}

/** Gives the login the texts of the demo accounts, which no other public page shows. */
export default function LoginLayout({ children, params: { locale } }: LoginLayoutProps) {
  return (
    <PageTexts locale={locale} domains={['demo']}>
      {children}
    </PageTexts>
  );
}
