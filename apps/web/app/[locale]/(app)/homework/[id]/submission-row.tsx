'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { Td, Tr } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  SUBMISSION_STATUSES,
  useRecordSubmission,
  type HomeworkSubmission,
  type SubmissionStatus,
} from '@/lib/api/homework';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';

const COMMENT_MAX = 2000;

export interface SubmissionRowProps {
  homeworkId: string;
  submission: HomeworkSubmission;
}

/** What one pupil handed in. The status is recorded as it is chosen, the comment on demand. */
export function SubmissionRow({ homeworkId, submission }: SubmissionRowProps) {
  const t = useSchoolTexts('homework');
  const tField = useTranslations('fields');
  const tCommon = useTranslations('common');
  const { studentId, studentName: name, inClass } = submission;
  const recording = useRecordSubmission(homeworkId, studentId);
  // Until something is typed, the comment is the one of the school, also when it changes there.
  const [typed, setTyped] = useState<string | null>(null);

  const comment = typed ?? submission.feedback ?? '';
  const isCommentChanged = comment.trim() !== (submission.feedback ?? '');
  useUnsavedChanges(isCommentChanged, recording.isPending);
  // While it is being saved, the choice just made; after a failure, what is stored.
  const status = recording.isPending ? recording.variables.status : submission.status;

  function saveComment(event: FormEvent) {
    event.preventDefault();
    if (isCommentChanged) recording.mutate({ status, feedback: comment.trim() || null });
  }

  return (
    <Tr className="align-top">
      <th
        scope="row"
        className="border-t border-hairline px-4 py-3 text-start font-medium text-foreground sm:min-w-52"
      >
        <span className="flex min-h-11 flex-col justify-center">
          {name}
          {!inClass && <span className="font-normal text-muted-foreground">{t('leftClass')}</span>}
        </span>
      </th>
      <Td className="py-3">
        <Select
          value={status}
          onChange={(event) => recording.mutate({ status: event.target.value as SubmissionStatus })}
          aria-label={tCommon('labelled', { label: tField('status'), value: name })}
          boxClassName="w-48"
        >
          {SUBMISSION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(`status.${value}`)}
            </option>
          ))}
        </Select>
        <p role="status" className="mt-1 min-h-5 text-sm text-muted-foreground">
          {recording.isPending ? tCommon('saving') : recording.isSuccess && tCommon('saved')}
        </p>
      </Td>
      <Td className="w-full min-w-64 space-y-2 py-3">
        <form onSubmit={saveComment} className="flex gap-2">
          <Input
            value={comment}
            onChange={(event) => setTyped(event.target.value)}
            maxLength={COMMENT_MAX}
            placeholder={t('commentOptional')}
            aria-label={t('commentFor', { name })}
            className="min-w-0"
          />
          {isCommentChanged && (
            <Button
              type="submit"
              disabled={recording.isPending}
              aria-label={t('saveCommentFor', { name })}
            >
              {tCommon('save')}
            </Button>
          )}
        </form>
        {recording.isError && (
          <NotSaved
            what={
              recording.variables.feedback === undefined
                ? t('statusNotSavedFor', {
                    status: t(`status.${recording.variables.status}`),
                    name,
                  })
                : t('commentNotSavedFor', { name })
            }
            error={recording.error}
          />
        )}
      </Td>
    </Tr>
  );
}
