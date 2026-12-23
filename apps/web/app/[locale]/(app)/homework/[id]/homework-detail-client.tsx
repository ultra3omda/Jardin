'use client';

import { Users } from 'lucide-react';

import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { formatDay } from '@/lib/api/classroom';
import { useHomeworkDetail, type Homework } from '@/lib/api/homework';
import { AttachmentLink } from '../attachment-link';
import { SubmissionRow } from './submission-row';

const COLUMNS = ['Élève', 'Statut', 'Commentaire'];

/** A homework, and what each pupil of the class handed in. */
export function HomeworkDetailClient({ id }: { id: string }) {
  const { data, isLoading, refetch } = useHomeworkDetail(id);
  if (isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (!data) return <ErrorRetry message="Impossible de charger le devoir." onRetry={refetch} />;

  const { homework, submissions } = data;
  const handedIn = submissions.filter(({ status }) => status !== 'PENDING').length;
  return (
    <div className="space-y-6">
      <Link
        href="/homework"
        className="text-sm font-medium text-navy-700 hover:underline dark:text-sky-300"
      >
        ← Tous les devoirs
      </Link>
      <Assignment homework={homework} />
      {submissions.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" aria-hidden="true" />}
          title="Aucun élève dans cette classe"
          description="Les élèves apparaîtront ici dès qu'ils seront dans la classe."
        />
      ) : (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">
            Suivi des rendus : {handedIn} sur {submissions.length}
          </h2>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-muted/50">
                <tr>
                  {COLUMNS.map((column) => (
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
  const { title, className, subjectName, dueDate, instructions, attachmentUrl } = homework;
  return (
    <header className="space-y-3 rounded-xl border bg-card p-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {[className, subjectName, `pour le ${formatDay(dueDate, 'full')}`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <p className="whitespace-pre-wrap text-sm">{instructions}</p>
      <AttachmentLink address={attachmentUrl} />
    </header>
  );
}
