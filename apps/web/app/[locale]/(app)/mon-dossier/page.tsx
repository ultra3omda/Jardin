'use client';

import { Elsewhere } from '@/components/hr/elsewhere';
import { MyContract } from '@/components/hr/my-contract';
import { MyLeaves } from '@/components/hr/my-leaves';
import { MyPayslips } from '@/components/hr/my-payslips';
import { SectionTabs, type Sections } from '@/components/hr/section-tabs';
import { useAuthStore } from '@/lib/auth/use-auth-store';

const SECTIONS: Sections = {
  leaves: { label: 'Congés', Section: MyLeaves },
  payslips: { label: 'Fiches de paie', Section: MyPayslips },
  contract: { label: 'Contrat', Section: MyContract },
};

interface Props {
  /** `?tab=payslips` opens the page on the payslips. */
  searchParams?: { tab?: string };
}

/** What the school keeps about one employee, for that employee. */
export default function OwnFilePage({ searchParams }: Props) {
  const role = useAuthStore((s) => s.user?.role);
  if (role !== 'TEACHER' && role !== 'STAFF') {
    return (
      <Elsewhere
        title="Mon dossier"
        text="Cette page est celle des enseignants et du personnel. La direction trouve leurs contrats, congés et fiches de paie dans le"
        link={{ href: '/hr', label: 'dossier du personnel' }}
      />
    );
  }
  return <SectionTabs label="Mon dossier" sections={SECTIONS} asked={searchParams?.tab} />;
}
