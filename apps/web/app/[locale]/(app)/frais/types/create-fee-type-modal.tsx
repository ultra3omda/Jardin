'use client';

import { changedFields, onlyChanged, schoolYearFrom } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { Controller, useForm, type UseFormReturn } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { NumberInput } from '@/components/ui/number-input';
import { useClasses } from '@/lib/api/classes';
import {
  createFeeType,
  FEE_CATEGORIES,
  FEE_RECURRENCES,
  updateFeeType,
  useFeeWrite,
  type FeeType,
  type FeeTypeChanges,
} from '@/lib/api/fees';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { levelsOf } from '@/lib/school/class-levels';
import { useCurrentSchoolYear } from '@/lib/school/use-current-school-year';
import { useToast } from '@/lib/ui/use-toast';
import {
  feeTypeSchema,
  MAX_FEE_NAME_LENGTH,
  type FeeTypeValues,
} from '@/lib/validation/fees.schemas';
import { DECIMALS } from '@/lib/validation/typed-amount';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  /** The fee to change; left out for a new one. */
  fee?: FeeType;
  onClose: () => void;
}

type FeeTypeForm = UseFormReturn<FeeTypeValues>;

/** What was typed anew: a colleague may have changed the rest since the window was opened. */
function changesTo(fee: FeeType, { name, defaultAmount }: FeeTypeValues): FeeTypeChanges {
  const opened = { name: fee.name, defaultAmount: fee.defaultAmount };
  const typed = { name, defaultAmount };
  return onlyChanged(typed, changedFields(opened, typed));
}

/**
 * Adds a fee to the catalogue, or changes its name and its amount. Its year and how often it
 * comes back are what the pupils were billed on: another one is another fee.
 */
export function FeeTypeWindow({ fee, onClose }: Props) {
  const t = useTranslations('fees');
  const tCommon = useTranslations('common');
  const toast = useToast();
  const form = useFeeTypeForm(fee);
  const { mutate, isPending, error } = useFeeWrite((token, values: FeeTypeValues) => {
    const { level, ...others } = values;
    return fee
      ? updateFeeType(token, fee.id, changesTo(fee, values))
      : createFeeType(token, { ...others, level: level || undefined });
  });
  const save = form.handleSubmit((values) => {
    if (fee && Object.keys(changesTo(fee, values)).length === 0) return onClose();
    mutate(values, {
      onSuccess: () => {
        toast.success(t(fee ? 'saved' : 'created'));
        onClose();
      },
    });
  });

  return (
    <Modal
      open
      title={fee ? tCommon('editNamed', { name: fee.name }) : t('new')}
      onClose={onClose}
      dismissible={false}
      isBusy={isPending}
    >
      <form noValidate onSubmit={save} className="space-y-4">
        <NameAndAmount form={form} isKnown={fee !== undefined} />
        {!fee && <YearLevelAndCategory form={form} />}
        <NotSaved what={t('notSaved')} error={error} />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? tCommon('saving') : fee ? tCommon('save') : t('create')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function useFeeTypeForm(fee?: FeeType): FeeTypeForm {
  const currentYear = useCurrentSchoolYear();
  return useForm<FeeTypeValues>({
    resolver: useSchemaResolver(feeTypeSchema),
    defaultValues: {
      name: fee?.name ?? '',
      recurrence: fee?.recurrence ?? 'MONTHLY',
      // Empty, not zero: a fee of zero is a choice, and has to be typed.
      defaultAmount: fee?.defaultAmount,
      schoolYear: fee?.schoolYear ?? currentYear,
      level: fee?.level ?? '',
      category: fee?.category ?? 'STANDARD',
    },
  });
}

function NameAndAmount({ form, isKnown }: { form: FeeTypeForm; isKnown: boolean }) {
  const t = useSchoolTexts('fees');
  const tField = useTranslations('fields');
  const { errors } = form.formState;
  return (
    <>
      <FormField label={tField('name')} error={errors.name?.message}>
        <Input
          required
          maxLength={MAX_FEE_NAME_LENGTH}
          placeholder={t('nameExample')}
          {...form.register('name')}
        />
      </FormField>
      {!isKnown && (
        <FormField label={t('recurrence')}>
          <select className={SELECT_CLASS} {...form.register('recurrence')}>
            {FEE_RECURRENCES.map((recurrence) => (
              <option key={recurrence} value={recurrence}>
                {t(`recurrences.${recurrence}`)}
              </option>
            ))}
          </select>
        </FormField>
      )}
      <Controller
        control={form.control}
        name="defaultAmount"
        render={({ field }) => (
          <FormField
            label={t(`amountFor.${form.watch('recurrence')}`)}
            hint={isKnown ? t('amountFromNow') : undefined}
            error={errors.defaultAmount?.message}
          >
            <NumberInput required decimals={DECIMALS} {...field} />
          </FormField>
        )}
      />
    </>
  );
}

function YearLevelAndCategory({ form }: { form: FeeTypeForm }) {
  const t = useSchoolTexts('fees');
  const tField = useSchoolTexts('fields');
  const tClasses = useTranslations('classes');
  const { data: classes = [] } = useClasses();
  const current = useCurrentSchoolYear();
  const next = schoolYearFrom(current, 1);
  return (
    <>
      <FormField label={tField('schoolYear')}>
        <select
          className={SELECT_CLASS}
          // The classes of the other year have levels of their own.
          {...form.register('schoolYear', { onChange: () => form.setValue('level', '') })}
        >
          <option value={current}>{tClasses('currentYear', { year: current })}</option>
          <option value={next}>{tClasses('nextYear', { year: next })}</option>
        </select>
      </FormField>
      <FormField label={tField('level')} hint={t('levelHint')}>
        <select className={SELECT_CLASS} {...form.register('level')}>
          <option value="">{t('everyLevel')}</option>
          {levelsOf(classes, form.watch('schoolYear')).map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
      </FormField>
      <FormField label={tField('category')}>
        <select className={SELECT_CLASS} {...form.register('category')}>
          {FEE_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {t(`categories.${category}`)}
            </option>
          ))}
        </select>
      </FormField>
    </>
  );
}
