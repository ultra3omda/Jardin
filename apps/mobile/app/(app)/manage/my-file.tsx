import { useTranslation } from 'react-i18next';

import { FileTabs } from '@/components/hr/file-tabs';
import { MyContracts } from '@/components/hr/my-contracts';
import { MyLeaves } from '@/components/hr/my-leaves';
import { MyPayslips } from '@/components/hr/my-payslips';

/** What the school knows of an employee as an employee, for them to read. */
export default function MyFileScreen() {
  const { t } = useTranslation();
  return (
    <FileTabs
      parts={[
        { value: 'leaves', label: t('hr.leave.title'), Content: MyLeaves },
        { value: 'payslips', label: t('hr.payslips.title'), Content: MyPayslips },
        { value: 'contract', label: t('hr.own.contract.tab'), Content: MyContracts },
      ]}
    />
  );
}
