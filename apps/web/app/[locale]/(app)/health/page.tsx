'use client';

import { useTranslations } from 'next-intl';

import { SectionTabs } from '@/components/crud/section-tabs';
import { HealthRecordsSection } from '@/components/health/health-records-section';
import { InfirmaryVisitsSection } from '@/components/health/infirmary-visits-section';
import { VaccinationsSection } from '@/components/health/vaccinations-section';
import { Notice } from '@/components/ui/notice';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The health of the pupils. `?tab=records` opens the health records. */
export default function HealthPage() {
  const t = useTranslations('health');
  const user = useAuthStore((s) => s.user);

  // The parents read what the direction and the staff write.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  return (
    <div className="space-y-6">
      {canManage ? (
        // It was there with the page: nothing to interrupt a screen reader with.
        <Notice announce={false}>{t('confidential')}</Notice>
      ) : (
        <p className="text-sm text-muted-foreground">{t('ofYourChildren')}</p>
      )}

      <SectionTabs
        label={t('title')}
        sections={{
          infirmary: { label: t('infirmary'), Section: InfirmaryVisitsSection },
          vaccinations: { label: t('vaccinations'), Section: VaccinationsSection },
          records: { label: t('records'), Section: HealthRecordsSection },
        }}
        sectionProps={{ canManage }}
      />
    </div>
  );
}
