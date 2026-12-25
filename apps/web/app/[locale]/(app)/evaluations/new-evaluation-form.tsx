'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useController, useForm } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { OptionsByYear } from '@/components/grades/options-by-year';
import { SelectBox } from '@/components/grades/select-box';
import { Button } from '@/components/ui/button';
import { ModalActions } from '@/components/ui/modal';
import type { useCreateEvaluation } from '@/lib/api/evaluations';
import type { GradePeriod } from '@/lib/api/grade-periods';
import type { Subject } from '@/lib/api/subjects';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { termForNewTest, useSchoolToday } from '@/lib/grades/school-terms';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import { newEvaluationSchema, type NewEvaluationValues } from '@/lib/validation/gradebook.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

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
  /** Owned by the window, which stays open until it is answered. */
  create: ReturnType<typeof useCreateEvaluation>;
  onCreated?: (evaluation: { id: string; gradePeriodId: string }) => void;
  onClose: () => void;
}

function isOutside(date: string, { startDate, endDate }: GradePeriod): boolean {
  return date !== '' && (date < startDate.slice(0, 10) || date > endDate.slice(0, 10));
}

export function NewEvaluationForm(props: NewEvaluationFormProps): JSX.Element {
  const t = useTranslations('evaluations');
  const tCommon = useTranslations('common');
  const { day } = useFormats();
  const evaluation = useNewEvaluation(props);
  const { form, term, save, isSaving, error } = evaluation;
  const { register, control, formState } = form;
  const { field: maxScore } = useController({ control, name: 'maxScore' });

  return (
    <form noValidate onSubmit={(event) => void save(event)} className="space-y-4">
      <ClassSubjectAndTerm {...props} {...evaluation} />
      <EvaluationDetailsFields
        fields={{ title: register('title'), date: register('date'), maxScore }}
        errors={formState.errors}
        dateHint={
          term && isOutside(form.watch('date'), term)
            ? t('outsideTerm', { start: day(term.startDate), end: day(term.endDate) })
            : undefined
        }
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <ModalActions>
        <Button type="button" variant="outline" onClick={props.onClose} disabled={isSaving}>
          {tCommon('cancel')}
        </Button>
        <Button type="submit" disabled={isSaving}>
          {tCommon(isSaving ? 'saving' : 'create')}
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
  const t = useTranslations('evaluations');
  const tClasses = useSchoolTexts('classes');
  const tField = useSchoolTexts('fields');
  const tTerms = useTranslations('terms');
  const { classes, isClassKnown, subjects, form, terms, term, schoolYear } = props;
  const { errors } = form.formState;
  const { register } = form;

  return (
    <>
      {!isClassKnown && (
        <FormField label={tField('class')} error={errors.classId?.message}>
          <SelectBox required {...register('classId')}>
            <option value="">{tClasses('choose')}</option>
            <OptionsByYear items={classes} />
          </SelectBox>
        </FormField>
      )}
      <FormField label={tField('subject')} error={errors.subjectId?.message}>
        <SelectBox required {...register('subjectId')}>
          <option value="">{tField('chooseSubject')}</option>
          {subjects.map(({ id, name, emoji }) => (
            <option key={id} value={id}>
              {emoji ? `${emoji} ${name}` : name}
            </option>
          ))}
        </SelectBox>
      </FormField>
      <FormField
        label={tField('term')}
        hint={
          schoolYear && terms.length === 0 ? t('noTermForYear', { year: schoolYear }) : undefined
        }
        error={errors.gradePeriodId?.message}
      >
        <SelectBox required disabled={terms.length === 0} {...register('gradePeriodId')}>
          {!term && <option value="">{tTerms('choose')}</option>}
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
  create,
  onCreated,
  onClose,
}: NewEvaluationFormProps) {
  const t = useTranslations('evaluations');
  const today = useSchoolToday();
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const form = useForm<NewEvaluationValues>({
    resolver: useSchemaResolver(newEvaluationSchema),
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
        toast.success(t('created'));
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
