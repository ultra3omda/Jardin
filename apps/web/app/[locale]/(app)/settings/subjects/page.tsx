'use client';

import { BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useSchoolSubjects, type SchoolSubject } from '@/lib/api/subjects';
import { useDirectionOnly } from '@/lib/grades/use-direction-only';

import { ArchivedSubjects } from './_components/archived-subjects';
import { RemoveSubjectDialog } from './_components/remove-subject-dialog';
import { SubjectModal } from './_components/subject-modal';
import { SubjectsTable } from './_components/subjects-table';

/** Settings, Subjects: what is taught, and what each subject weighs in the averages. */
export default function SubjectsSettingsPage() {
  return useDirectionOnly() ? <SubjectsSettings /> : null;
}

type OpenDialog =
  | { kind: 'edit'; subject?: SchoolSubject }
  | { kind: 'remove'; subject: SchoolSubject };

function SubjectsSettings() {
  const t = useTranslations('subjects');
  const tField = useTranslations('fields');
  const { data, isError, refetch } = useSchoolSubjects();
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [refusal, setRefusal] = useState<unknown>(null);
  const open = (next: OpenDialog) => {
    setRefusal(null);
    setDialog(next);
  };
  const close = () => setDialog(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={
          <Button variant="accent" onClick={() => open({ kind: 'edit' })}>
            {t('new')}
          </Button>
        }
      />
      <Refusal error={refusal} />
      {data ? (
        <Subjects
          subjects={data.items}
          onEdit={(subject) => open({ kind: 'edit', subject })}
          onRemove={(subject) => open({ kind: 'remove', subject })}
        />
      ) : isError ? (
        <ErrorRetry message={tField('subjectsNotLoaded')} onRetry={refetch} />
      ) : (
        <TableSkeleton rows={5} cols={4} />
      )}
      {dialog?.kind === 'edit' && <SubjectModal subject={dialog.subject} onClose={close} />}
      {dialog?.kind === 'remove' && (
        <RemoveSubjectDialog subject={dialog.subject} onRefused={setRefusal} onClose={close} />
      )}
    </div>
  );
}

interface SubjectsProps {
  subjects: SchoolSubject[];
  onEdit: (subject: SchoolSubject) => void;
  onRemove: (subject: SchoolSubject) => void;
}

function Subjects({ subjects, ...actions }: SubjectsProps) {
  const t = useTranslations('subjects');
  const offered = subjects.filter(({ archivedAt }) => archivedAt === null);
  const archived = subjects.filter(({ archivedAt }) => archivedAt !== null);
  return (
    <>
      {offered.length > 0 ? (
        <SubjectsTable subjects={offered} {...actions} />
      ) : (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
          title={t('none')}
          description={t('noneHint')}
        />
      )}
      {archived.length > 0 && <ArchivedSubjects subjects={archived} />}
    </>
  );
}
