'use client';

import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { Tabs, type TabDef } from '@/components/ui/tabs';
import { IncidentsSection } from '@/components/security/incidents-section';
import { VisitorsSection } from '@/components/security/visitors-section';
import { DrillsSection } from '@/components/security/drills-section';

const TABS: TabDef[] = [
  { id: 'incidents', label: 'Incidents' },
  { id: 'visitors', label: 'Visiteurs' },
  { id: 'drills', label: 'Exercices' },
];

export default function SecurityPage() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState('incidents');

  // RBAC (spec §4.8) : Sécurité = SCHOOL_ADMIN + STAFF uniquement.
  const canView = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';

  if (!canView) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">Sécurité</h1>
        </header>
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Accès non autorisé : la sécurité est réservée à la direction et au personnel habilité.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs label="Sections sécurité" tabs={TABS} active={tab} onChange={setTab}>
        {tab === 'incidents' && <IncidentsSection />}
        {tab === 'visitors' && <VisitorsSection />}
        {tab === 'drills' && <DrillsSection />}
      </Tabs>
    </div>
  );
}
