'use client';

import { LEGAL_TEXT_LENGTHS } from '@ecole-saas/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type { Control } from 'react-hook-form';

import { DetailSection } from '@/components/crud/detail-page';
import { SelectField, TextField } from '@/components/crud/form-fields';
import { NotSaved } from '@/components/crud/not-saved';
import { NumberField } from '@/components/crud/number-field';
import { useKeptForm } from '@/components/crud/use-kept-form';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Notice } from '@/components/ui/notice';
import { changeEmployeeFile, EMPLOYEE_FILES_KEY, type EmployeeFile } from '@/lib/api/legal-files';
import { useSchoolClock } from '@/lib/api/school-clock';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';
import {
  employeeFileChanges,
  employeeFileSchema,
  employeeFileValues,
  type EmployeeFileValues,
} from '@/lib/validation/legal-files.schemas';

const TWO_COLUMNS = 'grid gap-4 sm:grid-cols-2';

/** The direction writes what it knows, in any order: nothing is required to save. */
export function EmployeeFileForm({ file }: { file: EmployeeFile }) {
  const t = useTranslations('legalFiles');
  const toast = useToast();
  const client = useQueryClient();
  const token = useAuthStore((s) => s.accessToken);
  const today = useSchoolClock().today();
  const tProblems = useTranslations('legalFiles.problems');
  const schema = useMemo(() => employeeFileSchema(tProblems, today), [tProblems, today]);
  const { form, onSubmit, isSaving, error } = useKeptForm<EmployeeFileValues>({
    schema,
    kept: employeeFileValues(file),
    save: async (values, changed) => {
      const changes = employeeFileChanges(values, changed);
      const saved = await changeEmployeeFile(requireToken(token), file.userId, changes);
      await client.invalidateQueries({ queryKey: EMPLOYEE_FILES_KEY });
      return employeeFileValues(saved);
    },
    onSaved: () => toast.success(t('saved')),
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="max-w-[44rem] space-y-8">
        <WhatIsMissing missing={file.missing} />
        <Identity today={today} />
        <Work />
        <Family control={form.control} />
        <Payment />
        <NotSaved what={t('notSaved')} error={error} comesIntoView />
        {/* Nothing to save until something is typed. */}
        <Button type="submit" disabled={!form.formState.isDirty} loading={isSaving}>
          {t('save')}
        </Button>
      </form>
    </Form>
  );
}

function WhatIsMissing({ missing }: Pick<EmployeeFile, 'missing'>) {
  const t = useTranslations('legalFiles');
  const { list } = useFormats();
  if (missing.length === 0) return null;
  return (
    <Notice role="caution" title={t('toComplete')} announce={false}>
      {list(missing.map((need) => t(`needs.${need}`)))}
    </Notice>
  );
}

function Identity({ today }: { today: string }) {
  const t = useTranslations('legalFiles');
  return (
    <DetailSection title={t('sections.identity')}>
      <div className={TWO_COLUMNS}>
        <TextField
          name="idCardNumber"
          label={t('fields.idCardNumber')}
          hint={t('hints.idCardNumber')}
        />
        <TextField name="birthDate" type="date" max={today} label={t('fields.birthDate')} />
        <TextField name="cnssNumber" label={t('fields.cnssNumber')} hint={t('hints.cnssNumber')} />
        <TextField
          name="insuredName"
          label={t('fields.insuredName')}
          hint={t('hints.insuredName')}
          maxLength={LEGAL_TEXT_LENGTHS.insuredName}
        />
      </div>
      <TextField
        name="address"
        label={t('fields.address')}
        maxLength={LEGAL_TEXT_LENGTHS.address}
      />
    </DetailSection>
  );
}

function Work() {
  const t = useTranslations('legalFiles');
  return (
    <DetailSection title={t('sections.work')}>
      <div className={TWO_COLUMNS}>
        <TextField
          name="jobTitle"
          label={t('fields.jobTitle')}
          maxLength={LEGAL_TEXT_LENGTHS.jobTitle}
        />
        <TextField
          name="category"
          label={t('fields.category')}
          hint={t('hints.category')}
          maxLength={LEGAL_TEXT_LENGTHS.category}
        />
        <TextField
          name="hireDate"
          type="date"
          label={t('fields.hireDate')}
          hint={t('hints.hireDate')}
        />
      </div>
    </DetailSection>
  );
}

function Family({ control }: { control: Control<EmployeeFileValues> }) {
  const t = useTranslations('legalFiles');
  return (
    <DetailSection title={t('sections.family')}>
      <p className="text-sm text-muted-foreground">{t('hints.family')}</p>
      <div className={TWO_COLUMNS}>
        <SelectField name="isHeadOfFamily" label={t('fields.isHeadOfFamily')}>
          <option value="no">{t('no')}</option>
          <option value="yes">{t('yes')}</option>
        </SelectField>
        <NumberField
          control={control}
          name="dependentChildren"
          label={t('fields.dependentChildren')}
          hint={t('hints.dependentChildren')}
        />
        <NumberField
          control={control}
          name="studentChildren"
          label={t('fields.studentChildren')}
          hint={t('hints.studentChildren')}
        />
        <NumberField
          control={control}
          name="disabledChildren"
          label={t('fields.disabledChildren')}
          hint={t('hints.disabledChildren')}
        />
        <TextField name="familyProofsOn" type="date" label={t('fields.familyProofsOn')} />
        <SelectField name="taxRegime" label={t('fields.taxRegime')} hint={t('hints.taxRegime')}>
          <option value="SCALE">{t('taxRegimes.SCALE')}</option>
          <option value="FLAT_15">{t('taxRegimes.FLAT_15')}</option>
        </SelectField>
      </div>
    </DetailSection>
  );
}

function Payment() {
  const t = useTranslations('legalFiles');
  return (
    <DetailSection title={t('sections.payment')}>
      <div className={TWO_COLUMNS}>
        <SelectField name="paymentMode" label={t('fields.paymentMode')}>
          <option value="">{t('notSaid')}</option>
          <option value="TRANSFER">{t('paymentModes.TRANSFER')}</option>
          <option value="CHECK">{t('paymentModes.CHECK')}</option>
          <option value="CASH">{t('paymentModes.CASH')}</option>
        </SelectField>
        <TextField name="rib" label={t('fields.rib')} hint={t('hints.rib')} />
      </div>
    </DetailSection>
  );
}
