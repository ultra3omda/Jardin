'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { OptionsByYear } from '@/components/grades/options-by-year';
import { SelectBox } from '@/components/grades/select-box';
import { Button } from '@/components/ui/button';
import { ModalActions } from '@/components/ui/modal';
import { useCreateEvaluation } from '@/lib/api/evaluations';
import type { GradePeriod } from '@/lib/api/grade-periods';
import type { Subject } from '@/lib/api/subjects';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { dayText, termForNewTest, useSchoolToday } from '@/lib/grades/school-terms';
import { useToast } from '@/lib/ui/use-toast';
import { newEvaluationSchema, type NewEvaluationValues } from '@/lib/validation/gradebook.schemas';

import { EvaluationDetailsFields } from './evaluation-details-fields';

const USUAL_SCALE = 20;

export interface NewEvaluationFormProps {
  classes: { id: string; name: string; schoolYear: string }[];
  /** The class was chosen on the page behind: it is not asked again. */
  isClassKnown: boolean;
  subjects: Subject[];
  periods: GradePeriod[];
  /** What was already chosen on the page behind. */
  preset?: { classId?: string; subjectId?: string; gradePeriodId?: string };
  onCreated?: (evaluation: { id: string; gradePeriodId: string }) => void;
  onClose: () => void;
}

function dateHint(date: string, term: GradePeriod | undefined): string | undefined {
  if (!term || !date) return undefined;
  const [start, end] = [term.startDate.slice(0, 10), term.endDate.slice(0, 10)];
  if (date >= start && date <= end) return undefined;
  return `Cette date est en dehors de la période (${dayText(start)} – ${dayText(end)}).`;
}

export function NewEvaluationForm(props: NewEvaluationFormProps): JSX.Element {
  const evaluation = useNewEvaluation(props);
  const { form, term, save, isSaving, error } = evaluation;
  const { register, formState } = form;

  return (
    <form noValidate onSubmit={(event) => void save(event)} className="space-y-4">
      <ClassSubjectAndTerm {...props} {...evaluation} />
      <EvaluationDetailsFields
        fields={{
          title: register('title'),
          date: register('date'),
          maxScore: register('maxScore', { valueAsNumber: true }),
        }}
        errors={formState.errors}
        dateHint={dateHint(form.watch('date'), term)}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <ModalActions>
        <Button type="button" variant="outline" onClick={props.onClose}>
          Annuler
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Création…' : 'Créer'}
        </Button>
      </ModalActions>
    </form>
  );
}

type ClassSubjectAndTermProps = Pick<
  NewEvaluationFormProps,
  'classes' | 'isClassKnown' | 'subjects'
> &
  Pick<ReturnType<typeof useNewEvaluation>, 'form' | 'terms' | 'term' | 'schoolYear'>;

/** What the test belongs to; the class decides which terms there are. */
function ClassSubjectAndTerm(props: ClassSubjectAndTermProps): JSX.Element {
  const { classes, isClassKnown, subjects, form, terms, term, schoolYear } = props;
  const { errors } = form.formState;
  const { register } = form;

  return (
    <>
      {!isClassKnown && (
        <FormField label="Classe" error={errors.classId?.message}>
          <SelectBox required {...register('classId')}>
            <option value="">Choisir une classe</option>
            <OptionsByYear items={classes} />
          </SelectBox>
        </FormField>
      )}
      <FormField label="Matière" error={errors.subjectId?.message}>
        <SelectBox required {...register('subjectId')}>
          <option value="">Choisir une matière</option>
          {subjects.map(({ id, name, emoji }) => (
            <option key={id} value={id}>
              {emoji ? `${emoji} ${name}` : name}
            </option>
          ))}
        </SelectBox>
      </FormField>
      <FormField
        label="Période"
        hint={
          schoolYear && terms.length === 0
            ? `Aucune période n'existe pour ${schoolYear} : la direction la crée dans Paramètres, Périodes.`
            : undefined
        }
        error={errors.gradePeriodId?.message}
      >
        <SelectBox required disabled={terms.length === 0} {...register('gradePeriodId')}>
          {!term && <option value="">Choisir une période</option>}
          <OptionsByYear items={terms} openOnly />
        </SelectBox>
      </FormField>
    </>
  );
}

function useNewEvaluation({
  classes,
  periods,
  preset = {},
  onCreated,
  onClose,
}: NewEvaluationFormProps) {
  const today = useSchoolToday();
  const create = useCreateEvaluation();
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const form = useForm<NewEvaluationValues>({
    resolver: zodResolver(newEvaluationSchema),
    defaultValues: {
      classId: preset.classId || (classes.length === 1 ? classes[0].id : ''),
      subjectId: preset.subjectId ?? '',
      gradePeriodId: '',
      title: '',
      date: today,
      maxScore: USUAL_SCALE,
    },
  });
  const { setValue, watch } = form;
  const [classId, gradePeriodId] = watch(['classId', 'gradePeriodId']);
  const schoolYear = classes.find(({ id }) => id === classId)?.schoolYear;
  const terms = periods.filter((term) => term.schoolYear === schoolYear);
  const onScreen = terms.find(({ id, isClosed }) => id === preset.gradePeriodId && !isClosed);
  const proposedId = (onScreen ?? termForNewTest(terms, today))?.id ?? '';
  // A class of another year has other terms; within a year, the choice made is kept.
  useEffect(() => setValue('gradePeriodId', proposedId), [proposedId, setValue]);

  const save = form.handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: ({ id }) => {
        toast.success('Évaluation créée.');
        onCreated?.({ id, gradePeriodId: values.gradePeriodId });
        onClose();
      },
    }),
  );
  return {
    form,
    terms,
    term: terms.find(({ id }) => id === gradePeriodId),
    schoolYear,
    save,
    isSaving: create.isPending,
    error: create.isError ? errorMessage(create.error) : null,
  };
}
