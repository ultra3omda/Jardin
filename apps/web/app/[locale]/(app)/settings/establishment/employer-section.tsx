'use client';

import { LEGAL_TEXT_LENGTHS } from '@ecole-saas/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

import { SelectField, TextField } from '@/components/crud/form-fields';
import { NotSaved } from '@/components/crud/not-saved';
import { NumberField } from '@/components/crud/number-field';
import { useKeptForm } from '@/components/crud/use-kept-form';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Form } from '@/components/ui/form';
import { Notice } from '@/components/ui/notice';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import {
  changeEmployer,
  EMPLOYER_KEY,
  useEmployer,
  type EmployerProfile,
} from '@/lib/api/legal-files';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';
import {
  employerChanges,
  employerSchema,
  employerValues,
  type EmployerValues,
} from '@/lib/validation/legal-files.schemas';

import { SettingsSection } from '../_components/settings-section';

/** What the payslips and the declarations will say of the school, for the direction to fill in. */
export function EmployerSection() {
  const t = useTranslations('legalFiles.employer');
  const { data: employer, isLoading, refetch } = useEmployer();
  return (
    <SettingsSection title={t('title')} intro={t('text')}>
      {employer ? (
        <>
          <WhatIsMissing missing={employer.missing} />
          <EmployerForm employer={employer} />
        </>
      ) : isLoading ? (
        <TableSkeleton rows={4} cols={2} />
      ) : (
        <ErrorRetry message={t('notLoaded')} onRetry={refetch} />
      )}
    </SettingsSection>
  );
}

function WhatIsMissing({ missing }: Pick<EmployerProfile, 'missing'>) {
  const t = useTranslations('legalFiles');
  const { list } = useFormats();
  if (missing.length === 0) return null;
  return (
    <Notice role="caution" title={t('toComplete')} announce={false}>
      {list(missing.map((need) => t(`employer.needs.${need}`)))}
    </Notice>
  );
}

function EmployerForm({ employer }: { employer: EmployerProfile }) {
  const t = useTranslations('legalFiles.employer');
  const tProblems = useTranslations('legalFiles.problems');
  const toast = useToast();
  const client = useQueryClient();
  const token = useAuthStore((s) => s.accessToken);
  const schema = useMemo(() => employerSchema(tProblems), [tProblems]);
  const { form, onSubmit, isSaving, error } = useKeptForm<EmployerValues>({
    schema,
    kept: employerValues(employer),
    save: async (values, changed) => {
      const saved = await changeEmployer(requireToken(token), employerChanges(values, changed));
      client.setQueryData(EMPLOYER_KEY, saved);
      return employerValues(saved);
    },
    onSaved: () => toast.success(t('saved')),
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          name="legalName"
          label={t('legalName')}
          hint={t('legalNameHint')}
          maxLength={LEGAL_TEXT_LENGTHS.legalName}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            name="legalRepresentative"
            label={t('legalRepresentative')}
            maxLength={LEGAL_TEXT_LENGTHS.legalRepresentative}
          />
          <TextField
            name="sectorAgreement"
            label={t('sectorAgreement')}
            maxLength={LEGAL_TEXT_LENGTHS.sectorAgreement}
          />
          <TextField name="cnssNumber" label={t('cnssNumber')} />
          <TextField name="cnssOperationCode" label={t('cnssOperationCode')} />
          <NumberField
            control={form.control}
            name="workAccidentPercent"
            label={t('workAccidentRate')}
            hint={t('workAccidentRateHint')}
          />
          <WeeklyHours />
          <Answer name="owesTrainingTax" />
          <Answer name="owesHousingFund" />
          <NumberField control={form.control} name="payDay" label={t('payDay')} />
        </div>
        <NotSaved what={t('notSaved')} error={error} />
        {/* Nothing to save until something is typed. */}
        <Button type="submit" disabled={!form.formState.isDirty} loading={isSaving}>
          {t('save')}
        </Button>
      </form>
    </Form>
  );
}

function WeeklyHours() {
  const t = useTranslations('legalFiles');
  return (
    <SelectField name="weeklyHours" label={t('employer.weeklyHours')}>
      <option value="">{t('notSaid')}</option>
      <option value="40">{t('employer.hours', { count: 40 })}</option>
      <option value="48">{t('employer.hours', { count: 48 })}</option>
    </SelectField>
  );
}

/** Yes, no, or not answered yet: whether a school owes them depends on its status. */
function Answer({ name }: { name: 'owesTrainingTax' | 'owesHousingFund' }) {
  const t = useTranslations('legalFiles');
  return (
    <SelectField name={name} label={t(`employer.${name}`)}>
      <option value="">{t('notSaid')}</option>
      <option value="yes">{t('yes')}</option>
      <option value="no">{t('no')}</option>
    </SelectField>
  );
}
