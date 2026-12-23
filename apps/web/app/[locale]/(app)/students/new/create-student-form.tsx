'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useState } from 'react';
import {
  FormProvider,
  useController,
  useForm,
  useFormContext,
  type DefaultValues,
} from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { ComboPicker } from '@/components/pickers/combo-picker';
import { RelationOptions } from '@/components/students/relation-options';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Input } from '@/components/ui/input';
import { Link, useRouter } from '@/i18n/routing';
import { listParents } from '@/lib/api/staff';
import { createStudent, type StudentFile } from '@/lib/api/students';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import {
  createStudentSchema,
  type CreateStudentFormValues,
} from '@/lib/validation/student.schemas';

import { ClassField } from '../components/class-field';
import { PhotoUpload, type PhotoChoice } from '../components/photo-upload';
import {
  FieldGrid,
  FormCard,
  HealthCard,
  HomeFields,
  IdentityFields,
  PreviousSchoolingField,
  SELECT,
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
  const router = useRouter();
  const terms = useSchoolTerms();
  const errorText = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [photo, setPhoto] = useState<PhotoChoice>();
  const [created, setCreated] = useState<StudentFile | null>(null);
  const form = useForm<CreateStudentFormValues>({
    resolver: zodResolver(createStudentSchema),
    defaultValues: EMPTY_FORM,
  });
  useUnsavedChanges(form.formState.isDirty && !created);

  const create = useMutation({
    mutationFn: (values: CreateStudentFormValues) =>
      createStudent(requireToken(accessToken), values),
    onSuccess: (student) => {
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      setCreated(student);
    },
  });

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
        <FormCard title="Identité">
          <PhotoUpload initials="" value={photo} onChange={setPhoto} />
          <IdentityFields />
        </FormCard>
        <SchoolingCard />
        <FamilyCard />
        <HealthCard />

        {create.error && (
          <p className="text-sm text-destructive" role="alert">
            {errorText(create.error)}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push('/students' as Route)}>
            Annuler
          </Button>
          <Button type="submit" disabled={create.isPending}>
            {create.isPending ? 'Inscription…' : `Inscrire l’${terms.student.toLowerCase()}`}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

function SchoolingCard() {
  const { register, formState } = useFormContext<CreateStudentFormValues>();
  return (
    <FormCard title="Scolarité">
      <FieldGrid>
        <ClassField />
        <FormField
          label="Date d’inscription"
          error={formState.errors.enrollmentDate?.message}
          hint="Aujourd’hui si elle reste vide."
        >
          <Input type="date" {...register('enrollmentDate')} />
        </FormField>
      </FieldGrid>
      <PreviousSchoolingField />
    </FormCard>
  );
}

function FamilyCard() {
  const { register } = useFormContext<CreateStudentFormValues>();
  return (
    <FormCard title="Famille et contact">
      <FieldGrid>
        <ParentField />
        <FormField label="Lien de parenté">
          <select className={SELECT} {...register('parentRelationType')}>
            <RelationOptions />
          </select>
        </FormField>
      </FieldGrid>
      <HomeFields />
    </FormCard>
  );
}

/** The account that will read the file. It must exist first: the school opens it in Parents. */
function ParentField() {
  const { data, isLoading, isError, refetch } = useResource(['parents', 'options'], listParents);
  const { field, fieldState } = useController<CreateStudentFormValues, 'parentEmail'>({
    name: 'parentEmail',
  });
  const accounts = data?.items ?? [];
  if (isError) {
    return <ErrorRetry message="Impossible de charger les comptes parents." onRetry={refetch} />;
  }
  return (
    <div>
      <FormField label="Parent ou tuteur" required error={fieldState.error?.message}>
        <ComboPicker
          ref={field.ref}
          value={field.value}
          onChange={field.onChange}
          placeholder="Rechercher par nom ou e-mail…"
          emptyText={isLoading ? 'Chargement…' : 'Aucun parent ne correspond.'}
          options={accounts.map((p) => ({
            value: p.email,
            label: `${p.firstName} ${p.lastName}`,
            hint: p.email,
          }))}
        />
      </FormField>
      <p className="mt-1 text-xs text-muted-foreground">
        Pas encore de compte ?{' '}
        <Link href={'/parents' as Route} className="font-medium text-primary underline">
          Créez-le dans Parents
        </Link>
        .
      </p>
    </div>
  );
}
