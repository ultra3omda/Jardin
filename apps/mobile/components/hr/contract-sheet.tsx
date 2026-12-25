import { isoDateIn } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, Picker } from '@klasso/ui-mobile';
import { AmountField } from '@/components/ui/amount-field';
import { SheetFooter } from '@/components/ui/sheet-footer';
import type { ContractType, EmploymentContract } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { typedAmount } from '@/lib/school/money';
import { EmployeePicker } from './employee-picker';
import { wholeNumber } from './form-checks';
import { CONTRACT_TYPES, namesOf, optionsOf } from './labels';
import { standingOf, whoseEntry } from './texts';
import { useContractForm } from './use-contract-form';
import { employeeOption, useEmployees } from './use-employees';

const DAY = {
  autoCapitalize: 'none',
  keyboardType: 'numbers-and-punctuation',
} as const;

const MAX_NOTES = 2000;

/** Shows how a salary is typed. */
const A_SALARY = 1450.5;

interface ContractSheetProps {
  /** The contract to correct; `null` to write a new one. */
  contract: EmploymentContract | null;
  onClose: () => void;
}

export function ContractSheet({ contract, onClose }: ContractSheetProps) {
  const { t } = useTranslation();
  const { texts, problems, saving, change, save } = useContractForm(contract, onClose);
  const today = isoDateIn(useSchoolTimeZone());
  const isOver = contract !== null && standingOf(contract, today) === 'OVER';
  const day = { ...DAY, placeholder: t('fields.dateFormat') };
  return (
    <FormSheet
      visible
      title={t(contract ? 'hr.contracts.edit' : 'hr.contracts.new')}
      onClose={onClose}
      isBusy={saving.isPending}
      footer={
        <SheetFooter
          submitLabel={t(contract ? 'common.save' : 'hr.contracts.create')}
          onSubmit={save}
          onCancel={onClose}
          saving={saving}
        />
      }
    >
      {contract ? (
        // Whose contract it is does not change: a new one is written for somebody else.
        <FormField label={t('hr.employee')} value={whoseEntry(contract)} editable={false} />
      ) : (
        <NewEmployee
          value={texts.userId}
          onChange={(userId) => change({ userId })}
          error={problems.userId}
        />
      )}
      <Picker
        label={t('hr.contracts.type')}
        required
        value={texts.type}
        onChange={(type) => change({ type: type as ContractType })}
        options={optionsOf(namesOf(CONTRACT_TYPES))}
      />
      <AmountField
        label={t('hr.inDinars', { label: t('hr.contracts.baseSalary') })}
        required
        value={texts.baseSalary}
        onChangeText={(baseSalary) => change({ baseSalary })}
        error={problems.baseSalary}
        placeholder={typedAmount(A_SALARY)}
      />
      <FormField
        label={t('hr.start')}
        required
        value={texts.startDate}
        onChangeText={(startDate) => change({ startDate })}
        error={problems.startDate}
        {...day}
      />
      <FormField
        label={t('hr.end')}
        value={texts.endDate}
        onChangeText={(endDate) => change({ endDate })}
        error={problems.endDate}
        hint={t(isOver ? 'hr.contracts.over' : 'hr.contracts.noEnd')}
        {...day}
      />
      <FormField
        label={t('hr.contracts.weeklyHours')}
        value={texts.weeklyHours}
        onChangeText={(text) => change({ weeklyHours: wholeNumber(text) })}
        error={problems.weeklyHours}
        keyboardType="number-pad"
        placeholder={t('fields.optional')}
      />
      <FormField
        label={t('fields.notes')}
        value={texts.notes}
        onChangeText={(notes) => change({ notes })}
        hint={t('hr.contracts.notesHint')}
        multiline
        maxLength={MAX_NOTES}
      />
    </FormSheet>
  );
}

function NewEmployee(choice: {
  value: string;
  onChange: (userId: string) => void;
  error?: string;
}) {
  const employees = useEmployees();
  return (
    <EmployeePicker
      employees={employees}
      options={employees.active.map(employeeOption)}
      {...choice}
    />
  );
}
