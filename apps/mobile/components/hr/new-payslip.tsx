import { isoDateIn } from '@ecole-saas/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { DayField } from './day-field';
import { EmployeePicker } from './employee-picker';
import { isMonth, monthProblem } from './form-checks';
import { employeeOption, useEmployees, type Employees } from './use-employees';
import { useGeneratePayslip } from './use-generate-payslip';

const MONTH_LENGTH = 'YYYY-MM'.length;

/** A notice period may be paid for some months after somebody has left. */
const NOTICE_MONTHS = 3;

/** Those who may be paid for a month, some who left included: their contract has the last word. */
function employeesOf(month: string, { active, former }: Employees) {
  const mayBePaid = isMonth(month) ? former.filter(leftSince(month, NOTICE_MONTHS)) : [];
  return [
    ...active.map(employeeOption),
    ...mayBePaid.map(employeeOption).map(({ label, ...option }) => ({
      ...option,
      label: i18n.t('hr.whoLeft', { name: label }),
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
  const { t } = useTranslation();
  const today = isoDateIn(useSchoolTimeZone());
  const employees = useEmployees();
  const { making, generate } = useGeneratePayslip(onMade);
  const [month, setMonth] = useState(today.slice(0, MONTH_LENGTH));
  const [chosen, setChosen] = useState('');
  const [isChecked, setChecked] = useState(false);

  const options = employeesOf(month, employees);
  // Chosen for another month, and not to be paid for this one.
  const userId = options.some(({ value }) => value === chosen) ? chosen : '';
  const problem = monthProblem(month, today);

  function submit() {
    setChecked(true);
    if (!problem && userId) generate({ userId, period: month });
  }

  return (
    <View>
      <DayField
        label={t('hr.payslips.month')}
        required
        value={month}
        onChangeText={setMonth}
        error={isChecked ? problem : undefined}
        placeholder={t('hr.monthFormat')}
      />
      <EmployeePicker
        employees={employees}
        options={options}
        value={userId}
        onChange={setChosen}
        error={isChecked && !userId ? t('hr.problems.employee') : undefined}
      />
      <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
        {t('hr.payslips.fromContract')}
      </Text>
      <SheetFooter
        submitLabel={t('hr.payslips.generate')}
        onSubmit={submit}
        onCancel={onCancel}
        saving={making}
      />
    </View>
  );
}
