'use client';

import { useTranslations } from 'next-intl';

import { SectionTabs } from '@/components/crud/section-tabs';
import { DrillsSection } from '@/components/security/drills-section';
import { IncidentsSection } from '@/components/security/incidents-section';
import { VisitorsSection } from '@/components/security/visitors-section';

/** The safety of the school. `?tab=visitors` opens the visitors, `?tab=drills` the drills. */
export default function SecurityPage() {
  const t = useTranslations('security');

  return (
    <SectionTabs
      label={t('title')}
      sections={{
        incidents: { label: t('tabs.incidents'), Section: IncidentsSection },
        visitors: { label: t('tabs.visitors'), Section: VisitorsSection },
        drills: { label: t('tabs.drills'), Section: DrillsSection },
      }}
    />
  );
}
