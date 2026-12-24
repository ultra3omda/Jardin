'use client';

import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { Tabs, type TabDef } from '@/components/ui/tabs';
import { InfirmaryVisitsSection } from '@/components/health/infirmary-visits-section';
import { VaccinationsSection } from '@/components/health/vaccinations-section';
import { HealthRecordsSection } from '@/components/health/health-records-section';

const TABS: TabDef[] = [
  { id: 'infirmary', label: 'Infirmerie' },
  { id: 'vaccinations', label: 'Vaccinations' },
  { id: 'records', label: 'Dossiers médicaux' },
];

export default function HealthPage() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState('infirmary');

  // RBAC (spec §4.8) : SCHOOL_ADMIN + STAFF manage, PARENT reads, TEACHER no access.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';
  const canView = canManage || user?.role === 'PARENT';

  if (!canView) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">Santé</h1>
        </header>
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Accès non autorisé : les données de santé sont réservées à la direction, au personnel
          infirmier et aux parents concernés.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <p className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          Ces données médicales sont confidentielles. Ne les transmettez à personne sans
          l&apos;accord des parents.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Ce que l&apos;établissement a noté sur la santé de vos enfants.
        </p>
      )}

      <Tabs label="Sections santé" tabs={TABS} active={tab} onChange={setTab}>
        {tab === 'infirmary' && <InfirmaryVisitsSection canManage={canManage} />}
        {tab === 'vaccinations' && <VaccinationsSection canManage={canManage} />}
        {tab === 'records' && <HealthRecordsSection canManage={canManage} />}
      </Tabs>
    </div>
  );
}
