import { FileTabs } from '@/components/hr/file-tabs';
import { MyContracts } from '@/components/hr/my-contracts';
import { MyLeaves } from '@/components/hr/my-leaves';
import { MyPayslips } from '@/components/hr/my-payslips';

/** What the school knows of an employee as an employee, for them to read. */
export default function MyFileScreen() {
  return (
    <FileTabs
      parts={[
        { value: 'leaves', label: 'Congés', Content: MyLeaves },
        { value: 'payslips', label: 'Fiches de paie', Content: MyPayslips },
        { value: 'contract', label: 'Contrat', Content: MyContracts },
      ]}
    />
  );
}
