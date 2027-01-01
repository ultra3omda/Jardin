import { isoDateIn, standingOfContract, type PayBasis } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, Picker } from '@klasso/ui-mobile';
import { AmountField } from '@/components/ui/amount-field';
import { SheetFooter } from '@/components/ui/sheet-footer';
import type { ContractType, EmploymentContract } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { typedAmount } from '@/lib/school/money';
import { isHourly } from './contract-fields';
import { EndFields, LegalFields } from './contract-term-fields';
import { DayField } from './day-field';
import { EmployeePicker } from './employee-picker';
import { wholeNumber } from './form-checks';
import { CONTRACT_TYPES, PAY_BASES, namesOf, optionsOf } from './labels';
import { whoseEntry } from './texts';
import { useContractForm } from './use-contract-form';
import { employeeOption, useEmployees } from './use-employees';

const MAX_NOTES = 2000;

/** Shows how a salary is typed. */
const A_SALARY = 1450.5;
const A_RATE = 12.5;

/** What an end that is left out means, which depends on the contract. */
function endHint(type: ContractType, isOver: boolean) {
  const isFixedTerm = type === 'CDD';
  if (isOver) return isFixedTerm ? 'hr.contracts.overFixedTerm' : 'hr.contracts.over';
  return isFixedTerm ? null : 'hr.contracts.noEnd';
}

/** Over since its term came. One that was ended has its last day to correct instead. */
const isOverByItsTerm = (contract: EmploymentContract | null, today: string): boolean =>
  contract !== null && !contract.endedOn && standingOfContract(contract, today) === 'OVER';

/** What the amount is: a salary or a rate, and the one of the first day in a written contract. */
function payLabel(contract: EmploymentContract | null, isRate: boolean) {
  if (isRate) return contract ? 'hr.contracts.startingRate' : 'hr.contracts.hourlyRate';
  return contract ? 'hr.contracts.startingSalary' : 'hr.contracts.baseSalary';
}

interface ContractSheetProps {
  /** The contract to correct; `null` to write a new one. */
  contract: EmploymentContract | null;
  onClose: () => void;
}

export function ContractSheet({ contract, onClose }: ContractSheetProps) {
  const { t } = useTranslation();
  const form = useContractForm(contract, onClose);
  const { texts, problems, needs, saving, change, save } = form;
  const today = isoDateIn(useSchoolTimeZone());
  const isOver = isOverByItsTerm(contract, today);
  const hint = endHint(texts.type, isOver);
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
      <Picker
        label={t('hr.contracts.payBasis')}
        required
        value={texts.payBasis}
        onChange={(payBasis) => change({ payBasis: payBasis as PayBasis })}
        options={optionsOf(namesOf(PAY_BASES))}
      />
      <AmountField
        label={t('hr.inDinars', { label: t(payLabel(contract, isHourly(texts))) })}
        required
        value={texts.baseSalary}
        onChangeText={(baseSalary) => change({ baseSalary })}
        error={problems.baseSalary}
        placeholder={typedAmount(isHourly(texts) ? A_RATE : A_SALARY)}
        hint={contract ? t('hr.contracts.salaryChange') : undefined}
      />
      <DayField
        label={t('hr.start')}
        required
        value={texts.startDate}
        onChangeText={(startDate) => change({ startDate })}
        error={problems.startDate}
      />
      <DayField
        label={t('hr.end')}
        required={needs.end}
        value={texts.endDate}
        onChangeText={(endDate) => change({ endDate })}
        error={problems.endDate}
        hint={hint ? t(hint) : undefined}
      />
      <LegalFields {...form} />
      <FormField
        label={t('hr.contracts.weeklyHours')}
        required={needs.hours}
        value={texts.weeklyHours}
        onChangeText={(text) => change({ weeklyHours: wholeNumber(text) })}
        error={problems.weeklyHours}
        keyboardType="number-pad"
        placeholder={needs.hours ? undefined : t('fields.optional')}
      />
      {contract?.endedOn ? <EndFields {...form} /> : null}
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
