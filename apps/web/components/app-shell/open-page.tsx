'use client';

import { School } from 'lucide-react';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { Elsewhere, wayTo } from '@/components/ui/elsewhere';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { closedPage } from '@/lib/nav/closed-page';

/** Where those who have no school find them all. */
const LIST_OF_SCHOOLS: Partial<Record<UserRole, string>> = {
  SUPER_ADMIN: '/admin/tenants',
  COMMERCIAL: '/commercial',
};

/**
 * The page that was asked for, when it is made for this person. Otherwise they read whose it is:
 * the API would refuse what it shows, and trying again would change nothing.
 */
export function OpenPage({ children }: { children: ReactNode }) {
  const t = useSchoolTexts('shell');
  const { and } = useFormats();
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type ?? null);
  const pathname = usePathname() ?? '';

  const closed = role && closedPage(role, school, pathname);
  if (!closed) return <>{children}</>;
  if (closed.why === 'noSchool') return <PageOfASchool list={LIST_OF_SCHOOLS[role]} />;

  const home = wayTo('/dashboard');
  if (closed.why === 'primarySchools') {
    return (
      <Elsewhere
        title={t('closed.primarySchools.title')}
        text={t.rich('closed.primarySchools.text', { home })}
      />
    );
  }
  const people = and(closed.readers.map((reader) => t(`closed.readers.${reader}`)));
  return (
    <Elsewhere title={t(`pages.${closed.name}`)} text={t.rich('closed.others', { people, home })} />
  );
}

function PageOfASchool({ list }: { list?: string }) {
  const t = useSchoolTexts('shell.closed.noSchool');
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} />
      <EmptyState
        icon={<School className="h-8 w-8" aria-hidden="true" />}
        title={t('none')}
        description={t('text')}
        action={list ? { label: t('action'), href: list } : undefined}
      />
    </div>
  );
}
