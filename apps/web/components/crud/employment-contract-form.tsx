'use client';

import { needsWeeklyHours } from '@ecole-saas/shared';
import { useMessages, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm, useFormContext } from 'react-hook-form';

import { EmployeeSelect, type EmployeeOption } from '@/components/hr/employee-select';
import {
  CONTRACT_TYPES,
  END_REASONS,
  FIXED_TERM_REASONS,
  namesOf,
  PAY_BASES,
} from '@/components/hr/labels';
import { ReasonOptions } from '@/components/hr/reason-options';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import type { ErrorTexts } from '@/lib/api/error-message';
import { contractSchema, FIXED_TERM, type ContractValues } from '@/lib/validation/contract.schemas';
import { MAX_TEXT } from '@/lib/validation/hr.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { AmountField, LongTextField, SelectField, TextField } from './form-fields';
import { NumberField } from './number-field';

export interface EmploymentContractFormProps {
  employees: EmployeeOption[];
  /** The contract that is being corrected. Its employee does not change once it is written. */
  written?: ContractValues;
  /** Says how to make a contract that is over run again. */
  isOver?: boolean;
  submitLabel: string;
  pending: boolean;
  /** Says above the buttons that the last attempt failed, and why. */
  notSaved?: ReactNode;
  onSubmit: (values: ContractValues) => void;
  onCancel: () => void;
}

const NEW_CONTRACT: Partial<ContractValues> = {
  userId: '',
  type: 'CDI',
  payBasis: 'MONTHLY',
  startDate: '',
  endDate: '',
  fixedTermReason: '',
  trialEndDate: '',
  trialRenewedUntil: '',
  weeklyHours: null,
  endedOn: '',
  endReason: '',
  notes: '',
};

/** The sentence of a refusal of the API, to say it before anything is sent. */
function useRefusal(): (code: string) => string {
  const { errors } = useMessages() as unknown as { errors: ErrorTexts };
  const sentences: Record<string, string> = errors.codes;
  return (code) => sentences[code] ?? errors.generic;
}

export function EmploymentContractForm({
  employees,
  written,
  isOver,
  submitLabel,
  pending,
  notSaved,
  onSubmit,
  onCancel,
}: EmploymentContractFormProps) {
  const t = useTranslations('hr');
  const tCommon = useTranslations('common');
  const schema = contractSchema(useTranslations('hr.problems'), {
    before: written,
    refusal: useRefusal(),
  });
  const form = useForm<ContractValues>({
    resolver: useSchemaResolver(schema),
    defaultValues: written ?? NEW_CONTRACT,
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <FormField
          control={form.control}
          name="userId"
          render={({ field }) => (
            <FormItem required={!written}>
              <FormLabel>{t('employee')}</FormLabel>
              <FormControl>
                <EmployeeSelect employees={employees} {...field} disabled={!!written} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <PayFields written={written} />
          <DayFields written={written} isOver={isOver} />
          {written?.endedOn && <EndFields />}
        </div>
        <LongTextField
          name="notes"
          label={`${t('contracts.notes')} ${tCommon('optional')}`}
          maxLength={MAX_TEXT}
        />
        {written && <p className="text-sm text-muted-foreground">{t('contracts.salaryChange')}</p>}
        {notSaved}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={pending}>
            {submitLabel}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

type Written = Pick<EmploymentContractFormProps, 'written'>;

/** « Fin (facultatif) » as long as the contract does without it. */
function useLabel() {
  const tCommon = useTranslations('common');
  return (label: string, required: boolean) =>
    required ? label : `${label} ${tCommon('optional')}`;
}

/** What the contract is, and what it pays. */
function PayFields({ written }: Written) {
  const t = useTranslations('hr');
  const label = useLabel();
  const { control, watch } = useFormContext<ContractValues>();
  const [type, payBasis] = watch(['type', 'payBasis']);
  const isHourly = payBasis === 'HOURLY';
  const salary = isHourly
    ? t(written ? 'contracts.startingRate' : 'contracts.hourlyRate')
    : t(written ? 'contracts.startingSalary' : 'contracts.baseSalary');
  // A contract written before its hours were asked for can be corrected without them.
  const neverHadHours =
    written?.weeklyHours === null &&
    needsWeeklyHours(written) &&
    written.type === type &&
    written.payBasis === payBasis;
  const needsHours = needsWeeklyHours({ type, payBasis }) && !neverHadHours;
  return (
    <>
      <SelectField name="type" label={t('contracts.type')}>
        <Options names={namesOf(CONTRACT_TYPES, t)} />
      </SelectField>
      <SelectField name="payBasis" label={t('contracts.payBasis')}>
        <Options names={namesOf(PAY_BASES, t)} />
      </SelectField>
      <AmountField
        name="baseSalary"
        label={t('inDinars', { label: salary })}
        required
        placeholder={isHourly ? '12,500' : '2200'}
      />
      <NumberField
        control={control}
        name="weeklyHours"
        label={label(t('contracts.weeklyHours'), needsHours)}
        required={needsHours}
        placeholder="35"
      />
    </>
  );
}

/** When it runs: its first day, and the term or the trial period that the law allows it. */
function DayFields({ written, isOver }: Written & Pick<EmploymentContractFormProps, 'isOver'>) {
  const t = useTranslations('hr');
  const tFields = useTranslations('fields');
  const label = useLabel();
  const { watch } = useFormContext<ContractValues>();
  const [type, trialEndDate] = watch(['type', 'trialEndDate']);
  const isFixedTerm = type === FIXED_TERM;
  const wasFixedTerm = written?.type === FIXED_TERM;
  const needsEnd = isFixedTerm && !(wasFixedTerm && !written.endDate);
  const needsReason = !(wasFixedTerm && !written.fixedTermReason);
  return (
    <>
      <TextField name="startDate" type="date" label={tFields('start')} required />
      <TextField
        name="endDate"
        type="date"
        label={label(tFields('end'), needsEnd)}
        required={needsEnd}
        hint={isOver && !written?.endedOn && t('contracts.over')}
      />
      {isFixedTerm ? (
        <div className="sm:col-span-2">
          <SelectField
            name="fixedTermReason"
            label={label(t('contracts.fixedTermReason'), needsReason)}
            required={needsReason}
            hint={t('contracts.fixedTermHint')}
          >
            <ReasonOptions reasons={FIXED_TERM_REASONS} />
          </SelectField>
        </div>
      ) : (
        <>
          <TextField
            name="trialEndDate"
            type="date"
            label={label(t('contracts.trialEnd'), false)}
            hint={t('contracts.trialHint')}
          />
          {trialEndDate && (
            <TextField
              name="trialRenewedUntil"
              type="date"
              label={label(t('contracts.trialRenewed'), false)}
              hint={t('contracts.trialRenewedHint')}
            />
          )}
        </>
      )}
    </>
  );
}

/** How it ended, to correct it or to take it back. */
function EndFields() {
  const t = useTranslations('hr.contracts');
  return (
    <>
      <TextField name="endedOn" type="date" label={t('endedOn')} hint={t('endedOnHint')} />
      <SelectField name="endReason" label={t('endReason')}>
        <ReasonOptions reasons={END_REASONS} />
      </SelectField>
    </>
  );
}

function Options({ names }: { names: Record<string, string> }) {
  return Object.entries(names).map(([code, name]) => (
    <option key={code} value={code}>
      {name}
    </option>
  ));
}
