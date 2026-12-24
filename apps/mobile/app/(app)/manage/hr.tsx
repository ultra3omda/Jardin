import { useTranslation } from 'react-i18next';

import { ContractsTab } from '@/components/hr/contracts-tab';
import { FileTabs } from '@/components/hr/file-tabs';
import { LeavesTab } from '@/components/hr/leaves-tab';
import { PayslipsTab } from '@/components/hr/payslips-tab';

/** The file of the staff, for the direction. */
export default function StaffFileScreen() {
  const { t } = useTranslation();
  return (
    <FileTabs
      parts={[
        { value: 'contracts', label: t('hr.contracts.title'), Content: ContractsTab },
        { value: 'leaves', label: t('hr.leave.title'), Content: LeavesTab },
        { value: 'payslips', label: t('hr.payslips.title'), Content: PayslipsTab },
      ]}
    />
  );
}
