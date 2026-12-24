'use client';

import { useState } from 'react';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { Tabs, type TabDef } from '@/components/ui/tabs';
import { RoutesSection } from '@/components/transport/routes-section';
import { AssignmentsSection } from '@/components/transport/assignments-section';

const TABS: TabDef[] = [
  { id: 'routes', label: 'Lignes' },
  { id: 'assignments', label: 'Affectations' },
];

export default function TransportPage() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState('routes');

  // RBAC (spec §4.8) : SCHOOL_ADMIN + STAFF manage, PARENT reads, TEACHER no access.
  const canManage = user?.role === 'SCHOOL_ADMIN' || user?.role === 'STAFF';
  const canView = canManage || user?.role === 'PARENT';

  if (!canView) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">Transport scolaire</h1>
        </header>
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Accès non autorisé : la gestion du transport est réservée à la direction et au personnel.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Tabs label="Sections transport" tabs={TABS} active={tab} onChange={setTab}>
        {tab === 'routes' && <RoutesSection canManage={canManage} />}
        {tab === 'assignments' && <AssignmentsSection canManage={canManage} />}
      </Tabs>
    </div>
  );
}
