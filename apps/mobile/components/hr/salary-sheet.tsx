import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, FormSheet, Text, semantic } from '@klasso/ui-mobile';
import { AmountField } from '@/components/ui/amount-field';
import { CardAction } from '@/components/ui/card-actions';
import { NotDone } from '@/components/ui/not-done';
import { SheetFooter } from '@/components/ui/sheet-footer';
import type { ContractSalaryStep, EmploymentContract } from '@/lib/api/hr';
import { formatDay } from '@/lib/api/school-day';
import { asTitle } from '@/lib/i18n/punctuation';
import { typedAmount } from '@/lib/school/money';
import { isHourly } from './contract-fields';
import { contractPay } from './contract-texts';
import { DayField } from './day-field';
import { whoseEntry } from './texts';
import { useSalaryForm } from './use-salary-form';

/** Shows how a salary is typed. */
const A_SALARY = 1450.5;
const A_RATE = 12.5;

interface SalarySheetProps {
  contract: EmploymentContract;
  onClose: () => void;
}

/** What the contract paid, pays and will pay, and the day a new salary starts. */
export function SalarySheet({ contract, onClose }: SalarySheetProps) {
  const { t } = useTranslation();
  const form = useSalaryForm(contract, onClose);
  const { texts, problems, steps, saving, removing, change, save, remove } = form;
  const isBusy = saving.isPending || removing.isPending;
  return (
    <FormSheet
      visible
      title={t('hr.contracts.changeSalary')}
      onClose={onClose}
      isBusy={isBusy}
      footer={
        <SheetFooter
          submitLabel={t('common.save')}
          onSubmit={save}
          onCancel={onClose}
          saving={{ isPending: isBusy, error: saving.error }}
        />
      }
    >
      <View style={{ gap: 8, marginBottom: 16 }}>
        <Text variant="cardTitle">{whoseEntry(contract)}</Text>
        <Salaries contract={contract} steps={steps} isBusy={isBusy} onRemove={remove} />
        <NotDone what={t('hr.contracts.salaryNotRemoved')} error={removing.error} />
      </View>
      <AmountField
        label={t('hr.inDinars', {
          label: t(isHourly(contract) ? 'hr.contracts.newRate' : 'hr.contracts.newSalary'),
        })}
        required
        value={texts.baseSalary}
        onChangeText={(baseSalary) => change({ baseSalary })}
        error={problems.baseSalary}
        placeholder={typedAmount(isHourly(contract) ? A_RATE : A_SALARY)}
      />
      <DayField
        label={t('hr.contracts.effectiveOn')}
        required
        value={texts.effectiveOn}
        onChangeText={(effectiveOn) => change({ effectiveOn })}
        error={problems.effectiveOn}
      />
      <Text variant="hint" tone="muted">
        {t('hr.contracts.salaryHint')}
      </Text>
    </FormSheet>
  );
}

interface SalariesProps {
  contract: EmploymentContract;
  steps: readonly ContractSalaryStep[];
  isBusy: boolean;
  onRemove: (stepId: string) => void;
}

function Salaries({ contract, steps, isBusy, onRemove }: SalariesProps) {
  const { t } = useTranslation();
  const remove = t('common.remove');
  const amount = (text: string) => contractPay(contract, text);
  return (
    <Card style={{ paddingVertical: 0 }}>
      <Row
        when={t('hr.contracts.atStart')}
        amount={amount(contract.baseSalary)}
        isLast={!steps.length}
      />
      {steps.map((step, position) => {
        const since = t('hr.days.since', { day: formatDay(step.effectiveOn) });
        return (
          <Row
            key={step.id}
            when={asTitle(since)}
            amount={amount(step.baseSalary)}
            isLast={position === steps.length - 1}
          >
            <CardAction
              label={remove}
              name={t('common.labelled', { label: remove, value: since })}
              tone="negative"
              disabled={isBusy}
              onPress={() => onRemove(step.id)}
            />
          </Row>
        );
      })}
    </Card>
  );
}

interface RowProps {
  when: string;
  amount: string;
  isLast: boolean;
  /** What can be done with it, at the end of the line. */
  children?: ReactNode;
}

function Row({ when, amount, isLast, children }: RowProps) {
  return (
    <View
      style={{
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: semantic.hairline,
      }}
    >
      <View style={{ flex: 1, paddingVertical: 8 }}>
        <Text variant="hint" tone="muted">
          {when}
        </Text>
        <Text>{amount}</Text>
      </View>
      {children}
    </View>
  );
}
