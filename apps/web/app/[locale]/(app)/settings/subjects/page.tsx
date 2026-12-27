'use client';

import { BookOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Refusal } from '@/components/grades/refusal';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { useSchoolSubjects, type SchoolSubject } from '@/lib/api/subjects';

import { WaitingTable } from '../_components/waiting-table';

import { ArchivedSubjects } from './_components/archived-subjects';
import { RemoveSubjectDialog } from './_components/remove-subject-dialog';
import { SubjectModal } from './_components/subject-modal';
import { SubjectsTable } from './_components/subjects-table';

type OpenDialog =
  | { kind: 'edit'; subject?: SchoolSubject }
  | { kind: 'remove'; subject: SchoolSubject };

/** Settings, Subjects: what is taught, and what each subject weighs in the averages. */
export default function SubjectsSettingsPage() {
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
  const add = { label: t('new'), onClick: () => open({ kind: 'edit' }) };
  // With no subject offered, the button stands in the empty page: one main button at a time.
  const isEmpty = data?.items.every(({ archivedAt }) => archivedAt !== null) ?? false;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        description={t('intro')}
        actions={isEmpty ? undefined : <Button onClick={add.onClick}>{add.label}</Button>}
      />
      <Refusal error={refusal} />
      {data ? (
        <Subjects
          subjects={data.items}
          onAdd={add}
          onEdit={(subject) => open({ kind: 'edit', subject })}
          onRemove={(subject) => open({ kind: 'remove', subject })}
        />
      ) : isError ? (
        <ErrorRetry message={tField('subjectsNotLoaded')} onRetry={refetch} />
      ) : (
        <WaitingTable rows={5} cols={4} />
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
  /** What fills the page when no subject is offered. */
  onAdd: { label: string; onClick: () => void };
  onEdit: (subject: SchoolSubject) => void;
  onRemove: (subject: SchoolSubject) => void;
}

function Subjects({ subjects, onAdd, ...actions }: SubjectsProps) {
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
          action={onAdd}
        />
      )}
      {archived.length > 0 && <ArchivedSubjects subjects={archived} />}
    </>
  );
}
