import { ContractsTab } from '@/components/hr/contracts-tab';
import { FileTabs } from '@/components/hr/file-tabs';
import { LeavesTab } from '@/components/hr/leaves-tab';
import { PayslipsTab } from '@/components/hr/payslips-tab';

/** The file of the staff, for the direction. */
export default function StaffFileScreen() {
  return (
    <FileTabs
      parts={[
        { value: 'contracts', label: 'Contrats', Content: ContractsTab },
        { value: 'leaves', label: 'Congés', Content: LeavesTab },
        { value: 'payslips', label: 'Fiches de paie', Content: PayslipsTab },
      ]}
    />
  );
}
