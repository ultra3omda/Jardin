'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { PictoArch } from '@/components/pictos/arch';
import { PageSignProvider } from '@/components/ui/page-sign';
import { currentPage } from '@/lib/nav/current-page';
import { DOMAIN_LOOKS } from '@/lib/nav/domain-looks';
import { useMenu } from '@/lib/nav/use-menu';

/** Gives the titles of the pages the sign that their domain has on the menu. */
export function SignedPage({ children }: { children: ReactNode }) {
  const page = currentPage(useMenu(), usePathname() ?? '');
  const look = page && DOMAIN_LOOKS[page.section.id];
  return (
    <PageSignProvider value={look ? <PictoArch picto={look.picto} tint={look.tint} /> : null}>
      {children}
    </PageSignProvider>
  );
}
