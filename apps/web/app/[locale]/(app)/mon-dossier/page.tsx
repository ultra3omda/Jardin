'use client';

import { useTranslations } from 'next-intl';

import { Elsewhere, wayTo } from '@/components/ui/elsewhere';
import { MyContract } from '@/components/hr/my-contract';
import { MyEmployeeFile } from '@/components/hr/my-employee-file';
import { MyLeaves } from '@/components/hr/my-leaves';
import { MyPayslips } from '@/components/hr/my-payslips';
import { SectionTabs } from '@/components/crud/section-tabs';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** What the school keeps about one employee, for them. `?tab=payslips` opens the payslips. */
export default function OwnFilePage() {
  const t = useSchoolTexts('hr');
  const tFiles = useTranslations('legalFiles');
  const role = useAuthStore((s) => s.user?.role);
  if (role !== 'TEACHER' && role !== 'STAFF') {
    return (
      <Elsewhere title={t('ownTitle')} text={t.rich('onlyEmployees', { link: wayTo('/hr') })} />
    );
  }
  return (
    <SectionTabs
      label={t('ownTitle')}
      sections={{
        leaves: { label: t('leave.title'), Section: MyLeaves },
        payslips: { label: t('payslips.title'), Section: MyPayslips },
        contract: { label: t('own.contract.tab'), Section: MyContract },
        file: { label: tFiles('own.tab'), Section: MyEmployeeFile },
      }}
    />
  );
}
