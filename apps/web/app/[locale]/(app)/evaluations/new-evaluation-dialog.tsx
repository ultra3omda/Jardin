'use client';

import { useTranslations } from 'next-intl';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal } from '@/components/ui/modal';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useCreateEvaluation, useGradedClasses } from '@/lib/api/evaluations';
import { useGradePeriods } from '@/lib/api/grade-periods';
import { useSubjects } from '@/lib/api/subjects';

import { NewEvaluationForm, type NewEvaluationFormProps } from './new-evaluation-form';

type NewEvaluationDialogProps = Pick<NewEvaluationFormProps, 'preset' | 'onCreated' | 'onClose'> & {
  /** The class of the sheet on screen. Without it, the class is asked. */
  schoolClass?: { id: string; name: string; schoolYear: string };
};

/** Creates a test, once the lists its form offers are there. */
export function NewEvaluationDialog({
  schoolClass,
  ...form
}: NewEvaluationDialogProps): JSX.Element {
  const t = useTranslations('evaluations');
  const classes = useGradedClasses({ enabled: !schoolClass });
  const subjects = useSubjects();
  const periods = useGradePeriods();
  const create = useCreateEvaluation();
  const lists = [classes, subjects, periods];
  const isLoading = lists.some((list) => list.isLoading);
  const hasFailed = lists.some((list) => list.isError);

  return (
    <Modal
      open
      title={schoolClass ? t('newIn', { name: schoolClass.name }) : t('new')}
      onClose={form.onClose}
      dismissible={false}
      isBusy={create.isPending}
    >
      {isLoading ? (
        <TableSkeleton rows={4} cols={1} />
      ) : hasFailed ? (
        <ErrorRetry
          message={t('formNotLoaded')}
          onRetry={() => lists.filter((list) => list.isError).forEach((list) => list.refetch())}
        />
      ) : (
        <NewEvaluationForm
          {...form}
          create={create}
          classes={schoolClass ? [schoolClass] : (classes.data?.items ?? [])}
          isClassKnown={Boolean(schoolClass)}
          subjects={subjects.data?.items ?? []}
          periods={periods.data?.items ?? []}
        />
      )}
    </Modal>
  );
}
