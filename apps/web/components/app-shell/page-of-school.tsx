'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { Link } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { isForPrimaryOnly } from '@/lib/nav/page-of-school';

/**
 * The page that was asked for, when the school has a use for it. Somebody of a nursery who has the
 * address of the report cards reads why it is not for them, instead of an empty list.
 */
export function PageOfSchool({ children }: { children: ReactNode }) {
  const t = useTranslations('shell.primaryOnly');
  const role = useAuthStore((s) => s.user?.role);
  const type = useAuthStore((s) => s.tenant?.type);
  const pathname = usePathname() ?? '';

  if (!role || type !== 'KINDERGARTEN' || !isForPrimaryOnly(role, pathname)) return <>{children}</>;
  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} />
      <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        {t.rich('text', {
          home: (words) => (
            <Link href="/dashboard" className="font-medium underline">
              {words}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}
