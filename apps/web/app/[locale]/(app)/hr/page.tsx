'use client';

import { useState, type ComponentType } from 'react';

import { ContractsSection } from '@/components/hr/contracts-section';
import { LeavesSection } from '@/components/hr/leaves-section';
import { PayrollSection } from '@/components/hr/payroll-section';
import { StaffSection } from '@/components/hr/staff-section';
import { PageHeader } from '@/components/ui/page-header';
import { Tabs } from '@/components/ui/tabs';
import { Link } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';

const SECTIONS: Record<string, { label: string; Section: ComponentType }> = {
  staff: { label: 'Personnel', Section: StaffSection },
  contracts: { label: 'Contrats', Section: ContractsSection },
  leaves: { label: 'Congés', Section: LeavesSection },
  payslips: { label: 'Fiches de paie', Section: PayrollSection },
};

const TABS = Object.entries(SECTIONS).map(([id, { label }]) => ({ id, label }));

interface Props {
  /** `?tab=leaves` opens the page on the leave. */
  searchParams?: { tab?: string };
}

/** The staff file of the school, kept by the direction. */
export default function HrPage({ searchParams }: Props) {
  const role = useAuthStore((s) => s.user?.role);
  const asked = searchParams?.tab;
  const [tab, setTab] = useState(asked && asked in SECTIONS ? asked : 'staff');

  if (role !== 'SCHOOL_ADMIN' && role !== 'SUPER_ADMIN') return <OwnFileElsewhere />;
  const { Section } = SECTIONS[tab];
  return (
    <div className="space-y-6">
      <Tabs label="Dossier du personnel" tabs={TABS} active={tab} onChange={setTab}>
        <Section />
      </Tabs>
    </div>
  );
}

function OwnFileElsewhere() {
  return (
    <div className="space-y-6">
      <PageHeader title="Personnel et paie" />
      <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Cette page est réservée à la direction. Votre contrat, vos congés et vos fiches de paie sont
        dans{' '}
        <Link href="/mon-dossier" className="font-medium underline">
          Mon dossier
        </Link>
        .
      </p>
    </div>
  );
}
