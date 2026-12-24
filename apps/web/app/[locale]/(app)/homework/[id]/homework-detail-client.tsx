'use client';

import { Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BackLink } from '@/components/ui/back-link';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { WrittenText } from '@/components/ui/written-text';
import { useHomeworkDetail, type Homework } from '@/lib/api/homework';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { AttachmentLink } from '../attachment-link';
import { SubmissionRow } from './submission-row';

/** A homework, and what each pupil of the class handed in. */
export function HomeworkDetailClient({ id }: { id: string }) {
  const t = useSchoolTexts('homework');
  const tClasses = useSchoolTexts('classes');
  const tField = useSchoolTexts('fields');
  const { data, isLoading, refetch } = useHomeworkDetail(id);
  if (isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (!data) return <ErrorRetry message={t('oneNotLoaded')} onRetry={refetch} />;

  const { homework, submissions } = data;
  const handedIn = submissions.filter(({ status }) => status !== 'PENDING').length;
  return (
    <div className="space-y-6">
      <BackLink href="/homework" label={t('all')} />
      <Assignment homework={homework} />
      {submissions.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" aria-hidden="true" />}
          title={tClasses('noStudent')}
          description={t('noStudentHint')}
        />
      ) : (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">
            {t('followTitle', { number: handedIn, total: submissions.length })}
          </h2>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-muted/50">
                <tr>
                  {[tField('student'), tField('status'), tField('comment')].map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="px-4 py-3 text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {submissions.map((submission) => (
                  <SubmissionRow
                    key={submission.studentId}
                    homeworkId={homework.id}
                    submission={submission}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function Assignment({ homework }: { homework: Homework }) {
  const t = useTranslations('homework');
  const { list, longDay } = useFormats();
  const { title, className, subjectName, dueDate, instructions, attachmentUrl } = homework;
  return (
    <header className="space-y-3 rounded-xl border bg-card p-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {list([className, subjectName ?? ''].filter(Boolean))}
        </p>
        <p className="mt-1 text-sm font-medium">{t('due', { day: longDay(dueDate) })}</p>
      </div>
      <WrittenText className="text-sm">{instructions}</WrittenText>
      <AttachmentLink address={attachmentUrl} />
    </header>
  );
}
