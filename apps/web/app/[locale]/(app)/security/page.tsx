'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Tabs } from '@/components/ui/tabs';
import { IncidentsSection } from '@/components/security/incidents-section';
import { VisitorsSection } from '@/components/security/visitors-section';
import { DrillsSection } from '@/components/security/drills-section';

const TABS = ['incidents', 'visitors', 'drills'] as const;

export default function SecurityPage() {
  const t = useTranslations('security');
  const [tab, setTab] = useState<string>('incidents');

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
