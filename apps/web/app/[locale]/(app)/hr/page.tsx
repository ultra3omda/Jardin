'use client';

import { useTranslations } from 'next-intl';

import { ContractsSection } from '@/components/hr/contracts-section';
import { EmployeeFilesSection } from '@/components/hr/employee-files-section';
import { Elsewhere, wayTo } from '@/components/ui/elsewhere';
import { LeavesSection } from '@/components/hr/leaves-section';
import { PayrollSection } from '@/components/hr/payroll-section';
import { SectionTabs } from '@/components/crud/section-tabs';
import { StaffSection } from '@/components/hr/staff-section';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The staff file of the school, kept by the direction. `?tab=leaves` opens it on the leave. */
export default function HrPage() {
  const t = useTranslations('hr');
  const tFiles = useTranslations('legalFiles');
  const role = useAuthStore((s) => s.user?.role);
  if (role !== 'SCHOOL_ADMIN' && role !== 'SUPER_ADMIN') {
    return (
      <Elsewhere
        title={t('title')}
        text={t.rich('onlyDirection', { link: wayTo('/mon-dossier') })}
      />
    );
  }
  return (
    <SectionTabs
      label={t('title')}
      sections={{
        staff: { label: t('staff.title'), Section: StaffSection },
        files: { label: tFiles('title'), Section: EmployeeFilesSection },
        contracts: { label: t('contracts.title'), Section: ContractsSection },
        leaves: { label: t('leave.title'), Section: LeavesSection },
        payslips: { label: t('payslips.title'), Section: PayrollSection },
      }}
    />
  );
}
