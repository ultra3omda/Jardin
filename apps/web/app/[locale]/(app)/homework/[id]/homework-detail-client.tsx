'use client';

import { CalendarClock, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { BackLink } from '@/components/ui/back-link';
import { Surface } from '@/components/ui/card';
import { Table, TableBody, TableHead, Th } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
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
      <Assignment homework={homework} />
      {submissions.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" aria-hidden="true" />}
          title={tClasses('noStudent')}
          description={t('noStudentHint')}
        />
      ) : (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold tabular-nums text-foreground">
            {t('followTitle', { number: handedIn, total: submissions.length })}
          </h2>
          <Table label={t('follow')}>
            <TableHead>
              <Th>{tField('student')}</Th>
              <Th>{tField('status')}</Th>
              <Th>{tField('comment')}</Th>
            </TableHead>
            <TableBody>
              {submissions.map((submission) => (
                <SubmissionRow
                  key={submission.studentId}
                  homeworkId={homework.id}
                  submission={submission}
                />
              ))}
            </TableBody>
          </Table>
        </section>
      )}
    </div>
  );
}

/** The one head of the page, then what was asked: for when, the instructions and the file. */
function Assignment({ homework }: { homework: Homework }) {
  const t = useTranslations('homework');
  const { list, longDay } = useFormats();
  const { title, className, subjectName, dueDate, instructions, attachmentUrl } = homework;
  return (
    <>
      <div className="space-y-2">
        <BackLink href="/homework" label={t('all')} />
        <PageHeader
          title={title}
          description={list([className, subjectName ?? ''].filter(Boolean))}
        />
      </div>
      <Surface className="space-y-3">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          <CalendarClock className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          {t('due', { day: longDay(dueDate) })}
        </p>
        <WrittenText className="text-sm text-foreground">{instructions}</WrittenText>
        <AttachmentLink address={attachmentUrl} />
      </Surface>
    </>
  );
}
