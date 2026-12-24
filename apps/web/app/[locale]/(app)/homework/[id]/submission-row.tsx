'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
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
    <tr className="align-top hover:bg-muted/30">
      <th scope="row" className="px-4 py-3 text-start text-sm font-medium sm:min-w-52">
        {name}
        {!inClass && (
          <span className="block text-xs font-normal text-muted-foreground">{t('leftClass')}</span>
        )}
      </th>
      <td className="px-4 py-3">
        <select
          value={status}
          onChange={(event) => recording.mutate({ status: event.target.value as SubmissionStatus })}
          aria-label={tCommon('labelled', { label: tField('status'), value: name })}
          className="h-9 rounded-md border bg-white px-2 text-sm"
        >
          {SUBMISSION_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(`status.${value}`)}
            </option>
          ))}
        </select>
        <p role="status" className="mt-1 h-4 text-xs text-muted-foreground">
          {recording.isPending ? tCommon('saving') : recording.isSuccess && tCommon('saved')}
        </p>
      </td>
      <td className="w-full min-w-64 space-y-2 px-4 py-3">
        <form onSubmit={saveComment} className="flex gap-2">
          <input
            value={comment}
            onChange={(event) => setTyped(event.target.value)}
            maxLength={COMMENT_MAX}
            placeholder={t('commentOptional')}
            aria-label={t('commentFor', { name })}
            className="h-9 w-full min-w-0 rounded-md border bg-white px-2 text-sm"
          />
          {isCommentChanged && (
            <Button
              type="submit"
              size="sm"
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
      </td>
    </tr>
  );
}
