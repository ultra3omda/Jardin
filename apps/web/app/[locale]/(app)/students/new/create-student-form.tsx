'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  FormProvider,
  useController,
  useForm,
  useFormContext,
  type DefaultValues,
} from 'react-hook-form';

import { useEmailText } from '@/components/accounts/use-email-text';
import { FormField } from '@/components/crud/form-page';
import { ComboPicker } from '@/components/pickers/combo-picker';
import { RelationOptions } from '@/components/students/relation-options';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { Link, useRouter } from '@/i18n/routing';
import { listParents } from '@/lib/api/staff';
import { createStudent, type StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import {
  createStudentSchema,
  type CreateStudentFormValues,
} from '@/lib/validation/student.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { ClassField } from '../components/class-field';
import { PhotoUpload, type PhotoChoice } from '../components/photo-upload';
import {
  FieldGrid,
  FormCard,
  HealthCard,
  HomeFields,
  IdentityFields,
  PreviousSchoolingField,
} from '../components/student-fields';
import { StudentCreated } from './student-created';

const EMPTY_FORM: DefaultValues<CreateStudentFormValues> = {
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  nationality: '',
  motherTongue: 'ar',
  classId: '',
  enrollmentDate: '',
  previousSchooling: '',
  parentEmail: '',
  parentRelationType: 'MOTHER',
  siblingsCount: 0,
  addressLine: '',
  city: '',
  postalCode: '',
  country: 'TN',
  medicalNotes: '',
};

/** V2 — Module Élèves : l'inscription d'un élève, rattaché à sa classe et au compte d'un parent. */
export function CreateStudentForm() {
  const t = useSchoolTexts('students');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const errorText = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [photo, setPhoto] = useState<PhotoChoice>();
  const [created, setCreated] = useState<StudentFile | null>(null);
  const form = useForm<CreateStudentFormValues>({
    resolver: useSchemaResolver(createStudentSchema),
    defaultValues: EMPTY_FORM,
  });
  const create = useMutation({
    mutationFn: (values: CreateStudentFormValues) =>
      createStudent(requireToken(accessToken), values),
    onSuccess: (student) => {
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      setCreated(student);
    },
  });
  useUnsavedChanges(form.formState.isDirty && !created, create.isPending);

  if (created) {
    const startAgain = () => {
      form.reset(EMPTY_FORM);
      setPhoto(undefined);
      setCreated(null);
    };
    return <StudentCreated student={created} photo={photo ?? null} onNext={startAgain} />;
  }

  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit((values) => create.mutate(values))}
        noValidate
        className="space-y-6"
      >
        <FormCard title={t('sections.identity')}>
          <PhotoUpload initials="" value={photo} onChange={setPhoto} />
          <IdentityFields />
        </FormCard>
        <SchoolingCard />
        <FamilyCard />
        <HealthCard />

        {create.error && <Notice role="negative">{errorText(create.error)}</Notice>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => router.push('/students')}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" loading={create.isPending}>
            {t('enrol')}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

function SchoolingCard() {
  const t = useTranslations('students');
  const { register, formState } = useFormContext<CreateStudentFormValues>();
  return (
    <FormCard title={t('sections.schooling')}>
      <FieldGrid>
        <ClassField />
        <FormField
          label={t('enrolmentDate')}
          error={formState.errors.enrollmentDate?.message}
          hint={t('enrolmentToday')}
        >
          <Input type="date" {...register('enrollmentDate')} />
        </FormField>
      </FieldGrid>
      <PreviousSchoolingField />
    </FormCard>
  );
}

function FamilyCard() {
  const t = useTranslations('students');
  const { register } = useFormContext<CreateStudentFormValues>();
  return (
    <FormCard title={t('sections.family')}>
      <FieldGrid>
        <ParentField />
        <FormField label={t('relation')}>
          <Select {...register('parentRelationType')}>
            <RelationOptions />
          </Select>
        </FormField>
      </FieldGrid>
      <HomeFields />
    </FormCard>
  );
}

/** The account that will read the file. It must exist first: the school opens it in Parents. */
function ParentField() {
  const t = useTranslations('students');
  const tCommon = useTranslations('common');
  const emailText = useEmailText();
  const { data, isLoading, isError, refetch } = useResource(['parents', 'options'], listParents);
  const { field, fieldState } = useController<CreateStudentFormValues, 'parentEmail'>({
    name: 'parentEmail',
  });
  const accounts = data?.items ?? [];
  if (isError) {
    return <ErrorRetry message={t('accountsNotLoaded')} onRetry={refetch} />;
  }
  return (
    <div>
      <FormField label={t('parentOrGuardian')} required error={fieldState.error?.message}>
        <ComboPicker
          ref={field.ref}
          value={field.value}
          onChange={field.onChange}
          placeholder={t('searchAccount')}
          emptyText={isLoading ? tCommon('loading') : t('noAccountMatches')}
          options={accounts.map((p) => ({
            value: p.email,
            label: `${p.firstName} ${p.lastName}`,
            hint: emailText(p.email),
          }))}
        />
      </FormField>
      <p className="mt-1 text-sm text-muted-foreground">
        {t.rich('noAccountYet', {
          link: (chunks) => (
            <Link
              href="/parents"
              className="font-semibold text-primary underline underline-offset-2"
            >
              {chunks}
            </Link>
          ),
        })}
      </p>
    </div>
  );
}
