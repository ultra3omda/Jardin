import { isoDateIn, type ContractEndReason } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormSheet, Picker, Text, haptic } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { HR_KEY, endContract, type ContractEnd, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import { DayField } from './day-field';
import { endedOnProblem } from './form-checks';
import { END_REASONS, namesOf, optionsOf } from './labels';

interface EndContractSheetProps {
  contract: EmploymentContract;
  onClose: () => void;
}

/** The last day of a contract and why it is: today unless told otherwise, or a day to come. */
export function EndContractSheet({ contract, onClose }: EndContractSheetProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const today = isoDateIn(useSchoolTimeZone());
  const [endedOn, setEndedOn] = useState(contract.endedOn ?? today);
  const [endReason, setEndReason] = useState<ContractEndReason | ''>(contract.endReason ?? '');
  const [isChecked, setChecked] = useState(false);
  const ending = useMutation({
    mutationFn: (end: ContractEnd) => endContract(contract.id, end),
    onSuccess: () => {
      haptic('success');
      void queryClient.invalidateQueries({ queryKey: HR_KEY });
      onClose();
    },
  });
  const send = useSendOnce(ending.mutateAsync);
  const dayProblem = endedOnProblem(endedOn, contract);

  function submit() {
    setChecked(true);
    if (!dayProblem && endReason) send({ endedOn, endReason });
  }

  return (
    <FormSheet
      visible
      title={t('hr.contracts.endQuestion')}
      onClose={onClose}
      isBusy={ending.isPending}
      footer={
        <SheetFooter
          submitLabel={t('hr.contracts.end')}
          onSubmit={submit}
          onCancel={onClose}
          saving={ending}
        />
      }
    >
      <Text style={{ marginBottom: 16 }}>
        {t('hr.contracts.endText', { name: contract.employeeName })}
      </Text>
      <DayField
        label={t('hr.contracts.endedOn')}
        required
        value={endedOn}
        onChangeText={setEndedOn}
        error={isChecked ? dayProblem : undefined}
      />
      <Picker
        label={t('hr.contracts.endReason')}
        required
        value={endReason}
        onChange={(reason) => setEndReason(reason as ContractEndReason)}
        options={optionsOf(namesOf(END_REASONS))}
        placeholder={t('hr.contracts.chooseReason')}
        error={isChecked && !endReason ? t('hr.problems.endReason') : undefined}
      />
    </FormSheet>
  );
}
