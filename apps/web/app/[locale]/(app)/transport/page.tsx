'use client';

import { useTranslations } from 'next-intl';

import { SectionTabs } from '@/components/crud/section-tabs';
import { AssignmentsSection } from '@/components/transport/assignments-section';
import { RoutesSection } from '@/components/transport/routes-section';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The bus lines and the pupils they carry. `?tab=assignments` opens the pupils. */
export default function TransportPage() {
  const t = useTranslations('transport');
  const user = useAuthStore((s) => s.user);

  // The parents read what the direction and the staff write.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  return (
    <SectionTabs
      label={t('title')}
      sections={{
        lines: { label: t('lines'), Section: RoutesSection },
        assignments: { label: t('assignments'), Section: AssignmentsSection },
      }}
      sectionProps={{ canManage }}
    />
  );
}
