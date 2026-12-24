import { isoDateIn } from '@ecole-saas/shared';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { FormField, colors } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { EmployeePicker } from './employee-picker';
import { employeeOption, useEmployees, type Employees } from './use-employees';
import { useGeneratePayslip } from './use-generate-payslip';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONTH_LENGTH = 'YYYY-MM'.length;

/** A notice period may be paid for some months after somebody has left. */
const NOTICE_MONTHS = 3;

/** Those who may be paid for a month, some who left included: their contract has the last word. */
function employeesOf(month: string, { active, former }: Employees) {
  const mayBePaid = MONTH.test(month) ? former.filter(leftSince(month, NOTICE_MONTHS)) : [];
  return [
    ...active.map(employeeOption),
    ...mayBePaid.map(employeeOption).map(({ label, ...option }) => ({
      ...option,
      label: `${label} (parti)`,
    })),
  ];
}

/** Whether somebody left in this month, in one of the few before it, or later. */
function leftSince(month: string, monthsBefore: number) {
  const [year, number] = month.split('-').map(Number);
  const since = new Date(Date.UTC(year, number - 1 - monthsBefore)).toISOString();
  return ({ deletedAt }: { deletedAt: string | null }) => deletedAt !== null && deletedAt >= since;
}

interface NewPayslipProps {
  onMade: (id: string) => void;
  onCancel: () => void;
}

/** The month and the person: the rest comes from the contract. */
export function NewPayslip({ onMade, onCancel }: NewPayslipProps) {
  const timeZone = useSchoolTimeZone();
  const employees = useEmployees();
  const { making, generate } = useGeneratePayslip(onMade);
  const [month, setMonth] = useState(() => isoDateIn(timeZone).slice(0, MONTH_LENGTH));
  const [chosen, setChosen] = useState('');
  const [isChecked, setChecked] = useState(false);

  const options = employeesOf(month, employees);
  // Chosen for another month, and not to be paid for this one.
  const userId = options.some(({ value }) => value === chosen) ? chosen : '';

  function submit() {
    setChecked(true);
    if (MONTH.test(month) && userId) generate({ userId, period: month });
  }

  return (
    <View>
      <FormField
        label="Mois"
        required
        value={month}
        onChangeText={setMonth}
        error={
          isChecked && !MONTH.test(month) ? 'Indiquez le mois, par exemple 2026-12.' : undefined
        }
        placeholder="AAAA-MM"
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
      />
      <EmployeePicker
        employees={employees}
        options={options}
        value={userId}
        onChange={setChosen}
        error={isChecked && !userId ? 'Choisissez un employé.' : undefined}
      />
      <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700], marginBottom: 14 }}>
        La fiche part du salaire de base du contrat en vigueur ce mois-là. Vous ajoutez ensuite les
        gains et les retenues.
      </Text>
      <SheetFooter submitLabel="Générer" onSubmit={submit} onCancel={onCancel} saving={making} />
    </View>
  );
}
