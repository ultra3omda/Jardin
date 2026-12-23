'use client';

import { Elsewhere } from '@/components/hr/elsewhere';
import { MyContract } from '@/components/hr/my-contract';
import { MyLeaves } from '@/components/hr/my-leaves';
import { MyPayslips } from '@/components/hr/my-payslips';
import { SectionTabs, type Sections } from '@/components/hr/section-tabs';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

const SECTIONS: Sections = {
  leaves: { label: 'Congés', Section: MyLeaves },
  payslips: { label: 'Fiches de paie', Section: MyPayslips },
  contract: { label: 'Contrat', Section: MyContract },
};

/** What the school keeps about one employee, for them. `?tab=payslips` opens the payslips. */
export default function OwnFilePage() {
  const role = useAuthStore((s) => s.user?.role);
  const teachers = useSchoolTerms().teachers.toLowerCase();
  if (role !== 'TEACHER' && role !== 'STAFF') {
    return (
      <Elsewhere
        title="Mon dossier"
        text={`Cette page est celle des ${teachers} et du personnel. La direction trouve leurs contrats, congés et fiches de paie dans le`}
        link={{ href: '/hr', label: 'dossier du personnel' }}
      />
    );
  }
  return <SectionTabs label="Mon dossier" sections={SECTIONS} />;
}
