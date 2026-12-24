'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { PageHeader } from '@/components/ui/page-header';
import { ReservedTo } from '@/components/ui/reserved-to';
import { Tabs } from '@/components/ui/tabs';
import { RoutesSection } from '@/components/transport/routes-section';
import { AssignmentsSection } from '@/components/transport/assignments-section';

const TABS = ['lines', 'assignments'] as const;

export default function TransportPage() {
  const t = useTranslations('transport');
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<string>('lines');

  // RBAC (spec §4.8) : SCHOOL_ADMIN + STAFF manage, PARENT reads, TEACHER no access.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';
  const canView = canManage || user?.role === 'PARENT';

  if (!canView) {
    return (
      <div className="space-y-6">
        <PageHeader title={t('title')} />
        <ReservedTo people="staffAndParents" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs
        label={t('title')}
        tabs={TABS.map((id) => ({ id, label: t(id) }))}
        active={tab}
        onChange={setTab}
      >
        {tab === 'lines' && <RoutesSection canManage={canManage} />}
        {tab === 'assignments' && <AssignmentsSection canManage={canManage} />}
      </Tabs>
    </div>
  );
}
