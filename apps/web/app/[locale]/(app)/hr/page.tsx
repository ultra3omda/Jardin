'use client';

import { ContractsSection } from '@/components/hr/contracts-section';
import { Elsewhere } from '@/components/hr/elsewhere';
import { LeavesSection } from '@/components/hr/leaves-section';
import { PayrollSection } from '@/components/hr/payroll-section';
import { SectionTabs, type Sections } from '@/components/hr/section-tabs';
import { StaffSection } from '@/components/hr/staff-section';
import { useAuthStore } from '@/lib/auth/use-auth-store';

const SECTIONS: Sections = {
  staff: { label: 'Personnel', Section: StaffSection },
  contracts: { label: 'Contrats', Section: ContractsSection },
  leaves: { label: 'Congés', Section: LeavesSection },
  payslips: { label: 'Fiches de paie', Section: PayrollSection },
};

interface Props {
  /** `?tab=leaves` opens the page on the leave. */
  searchParams?: { tab?: string };
}

/** The staff file of the school, kept by the direction. */
export default function HrPage({ searchParams }: Props) {
  const role = useAuthStore((s) => s.user?.role);
  if (role !== 'SCHOOL_ADMIN' && role !== 'SUPER_ADMIN') {
    return (
      <Elsewhere
        title="Personnel et paie"
        text="Cette page est réservée à la direction. Votre contrat, vos congés et vos fiches de paie sont dans"
        link={{ href: '/mon-dossier', label: 'Mon dossier' }}
      />
    );
  }
  return <SectionTabs label="Dossier du personnel" sections={SECTIONS} asked={searchParams?.tab} />;
}
