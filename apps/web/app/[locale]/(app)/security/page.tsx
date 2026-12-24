'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { PageHeader } from '@/components/ui/page-header';
import { ReservedTo } from '@/components/ui/reserved-to';
import { Tabs } from '@/components/ui/tabs';
import { IncidentsSection } from '@/components/security/incidents-section';
import { VisitorsSection } from '@/components/security/visitors-section';
import { DrillsSection } from '@/components/security/drills-section';

const TABS = ['incidents', 'visitors', 'drills'] as const;

export default function SecurityPage() {
  const t = useTranslations('security');
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<string>('incidents');

  // RBAC (spec §4.8) : Sécurité = SCHOOL_ADMIN + STAFF uniquement.
  const canView = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  if (!canView) {
    return (
      <div className="space-y-6">
        <PageHeader title={t('title')} />
        <ReservedTo people="staff" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs
        label={t('title')}
        tabs={TABS.map((id) => ({ id, label: t(`tabs.${id}`) }))}
        active={tab}
        onChange={setTab}
      >
        {tab === 'incidents' && <IncidentsSection />}
        {tab === 'visitors' && <VisitorsSection />}
        {tab === 'drills' && <DrillsSection />}
      </Tabs>
    </div>
  );
}
