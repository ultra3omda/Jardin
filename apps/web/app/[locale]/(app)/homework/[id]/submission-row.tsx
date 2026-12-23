'use client';

import { useState, type FormEvent } from 'react';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import {
  SUBMISSION_STATUS_LABELS,
  useRecordSubmission,
  type HomeworkSubmission,
  type Recording,
  type SubmissionStatus,
} from '@/lib/api/homework';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';

const STATUSES: SubmissionStatus[] = ['PENDING', 'SUBMITTED', 'LATE'];
const COMMENT_MAX = 2000;

function whatFailed({ status, feedback }: Recording, studentName: string): string {
  const what =
    feedback === undefined ? `« ${SUBMISSION_STATUS_LABELS[status]} »` : 'Le commentaire';
  return `${what} n'est pas enregistré pour ${studentName}.`;
}

export interface SubmissionRowProps {
  homeworkId: string;
  submission: HomeworkSubmission;
}

/** What one pupil handed in. The status is recorded as it is chosen, the comment on demand. */
export function SubmissionRow({ homeworkId, submission }: SubmissionRowProps) {
  const { studentId, studentName, inClass } = submission;
  const recording = useRecordSubmission(homeworkId, studentId);
  // Until something is typed, the comment is the one of the school, also when it changes there.
  const [typed, setTyped] = useState<string | null>(null);

  const comment = typed ?? submission.feedback ?? '';
  const isCommentChanged = comment.trim() !== (submission.feedback ?? '');
  useUnsavedChanges(isCommentChanged);
  // While it is being saved, the choice just made; after a failure, what is stored.
  const status = recording.isPending ? recording.variables.status : submission.status;

  function saveComment(event: FormEvent) {
    event.preventDefault();
    if (isCommentChanged) recording.mutate({ status, feedback: comment.trim() || null });
  }

  return (
    <tr className="align-top hover:bg-muted/30">
      <th scope="row" className="px-4 py-3 text-left text-sm font-medium sm:min-w-52">
        {studentName}
        {!inClass && (
          <span className="block text-xs font-normal text-muted-foreground">
            N&apos;est plus dans la classe
          </span>
        )}
      </th>
      <td className="px-4 py-3">
        <select
          value={status}
          onChange={(event) => recording.mutate({ status: event.target.value as SubmissionStatus })}
          aria-label={`Statut de ${studentName}`}
          className="h-9 rounded-md border bg-white px-2 text-sm"
        >
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {SUBMISSION_STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <p role="status" className="mt-1 h-4 text-xs text-muted-foreground">
          {recording.isPending ? 'Enregistrement…' : recording.isSuccess ? 'Enregistré' : ''}
        </p>
      </td>
      <td className="w-full min-w-64 space-y-2 px-4 py-3">
        <form onSubmit={saveComment} className="flex gap-2">
          <input
            value={comment}
            onChange={(event) => setTyped(event.target.value)}
            maxLength={COMMENT_MAX}
            placeholder="Facultatif"
            aria-label={`Commentaire pour ${studentName}`}
            className="h-9 w-full min-w-0 rounded-md border bg-white px-2 text-sm"
          />
          {isCommentChanged && (
            <Button
              type="submit"
              size="sm"
              disabled={recording.isPending}
              aria-label={`Enregistrer le commentaire pour ${studentName}`}
            >
              Enregistrer
            </Button>
          )}
        </form>
        {recording.isError && (
          <NotSaved what={whatFailed(recording.variables, studentName)} error={recording.error} />
        )}
      </td>
    </tr>
  );
}
