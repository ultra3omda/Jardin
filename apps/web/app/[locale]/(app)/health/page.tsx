'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { PageHeader } from '@/components/ui/page-header';
import { ReservedTo } from '@/components/ui/reserved-to';
import { Tabs } from '@/components/ui/tabs';
import { InfirmaryVisitsSection } from '@/components/health/infirmary-visits-section';
import { VaccinationsSection } from '@/components/health/vaccinations-section';
import { HealthRecordsSection } from '@/components/health/health-records-section';

const TABS = ['infirmary', 'vaccinations', 'records'] as const;

export default function HealthPage() {
  const t = useTranslations('health');
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<string>('infirmary');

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
      {canManage ? (
        <p className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          {t('confidential')}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{t('ofYourChildren')}</p>
      )}

      <Tabs
        label={t('title')}
        tabs={TABS.map((id) => ({ id, label: t(id) }))}
        active={tab}
        onChange={setTab}
      >
        {tab === 'infirmary' && <InfirmaryVisitsSection canManage={canManage} />}
        {tab === 'vaccinations' && <VaccinationsSection canManage={canManage} />}
        {tab === 'records' && <HealthRecordsSection canManage={canManage} />}
      </Tabs>
    </div>
  );
}
