'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { CrudModal } from '@/components/crud/crud-modal';
import { SelectField, TextField } from '@/components/crud/form-fields';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import { endContract, type ContractEnd, type EmploymentContract } from '@/lib/api/hr';
import { useSchoolClock } from '@/lib/api/school-clock';
import { contractEndSchema, type ContractEndValues } from '@/lib/validation/contract.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { END_REASONS } from './labels';
import { ReasonOptions } from './reason-options';
import { useContractSaving } from './use-contract-saving';

interface Props {
  contract: EmploymentContract;
  onClose: () => void;
}

/** The last day of a contract and why it is: today unless told otherwise, or a day to come. */
export function EndContract({ contract, onClose }: Props) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const today = useSchoolClock().today();
  const form = useForm<ContractEndValues>({
    resolver: useSchemaResolver(contractEndSchema(useTranslations('hr.problems'), contract)),
    defaultValues: {
      endedOn: contract.endedOn ?? today,
      endReason: contract.endReason ?? '',
    },
  });
  const { pending, notSaved, onSubmit } = useContractSaving<ContractEndValues>({
    // The schema refuses a reason that was not chosen.
    save: (token, values) => endContract(token, contract.id, values as ContractEnd),
    done: ({ endedOn }) => t(endedOn > today ? 'contracts.endPlanned' : 'contracts.ended'),
    notDone: t('contracts.notEnded'),
    onClose,
  });
  return (
    <CrudModal
      open
      title={t('contracts.endQuestion')}
      description={t('contracts.endText', { name: contract.employeeName })}
      onClose={onClose}
      dismissible={false}
      isBusy={pending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <TextField name="endedOn" type="date" label={t('contracts.endedOn')} required />
          <SelectField name="endReason" label={t('contracts.endReason')} required>
            <ReasonOptions reasons={END_REASONS} />
          </SelectField>
          {notSaved}
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" loading={pending}>
              {t('contracts.end')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </CrudModal>
  );
}
