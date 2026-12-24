'use client';

import { School } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useDirectionOnly } from '@/lib/grades/use-direction-only';

/**
 * A page about one school, for its director. The platform has no school, and the API
 * refuses it one: it is told so. Anyone else goes back to the dashboard.
 */
export function SchoolOnly({ title, children }: { title: string; children: ReactNode }) {
  const t = useTranslations('schools.noSchool');
  const hasSchool = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  if (!useDirectionOnly()) return null;
  if (hasSchool) return <>{children}</>;
  return (
    <div className="space-y-6">
      <PageHeader title={title} />
      <EmptyState
        icon={<School className="h-8 w-8" aria-hidden="true" />}
        title={t('title')}
        description={t('text')}
        action={{ label: t('action'), href: '/admin/tenants' }}
      />
    </div>
  );
}
