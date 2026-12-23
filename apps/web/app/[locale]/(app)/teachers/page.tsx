'use client';

import { useState } from 'react';

import { openFirst } from '@/components/accounts/open-first';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { listTeacherAccounts } from '@/lib/api/teachers';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { TeacherDialogs, type TeacherQuestion } from './teacher-dialogs';
import { TeachersTable } from './teachers-table';

export default function TeachersPage() {
  const terms = useSchoolTerms();
  const role = useAuthStore((s) => s.user?.role);
  const canManage = role === 'SCHOOL_ADMIN' || role === 'SUPER_ADMIN';
  const { data, isLoading, isError, refetch } = useResource(
    ['teachers', 'accounts'],
    listTeacherAccounts,
  );
  const [question, setQuestion] = useState<TeacherQuestion | null>(null);

  const teachers = openFirst(data?.items ?? []);
  const add = {
    label: `Ajouter un ${terms.teacher.toLowerCase()}`,
    onClick: () => setQuestion({ kind: 'create' }),
  };

  return (
    <>
      <ResourceListPage
        title={terms.teachers}
        description={`Gérez les ${terms.teachers.toLowerCase()} de votre établissement.`}
        action={canManage && <Button onClick={add.onClick}>{add.label}</Button>}
        isLoading={isLoading}
        isError={isError}
        isEmpty={teachers.length === 0}
        onRetry={refetch}
        errorMessage={`Impossible de charger les ${terms.teachers.toLowerCase()}.`}
        emptyTitle={`Aucun ${terms.teacher.toLowerCase()}`}
        emptyDescription={`Commencez par ajouter un ${terms.teacher.toLowerCase()} à votre établissement.`}
        emptyAction={canManage ? add : undefined}
        skeletonCols={canManage ? 5 : 4}
      >
        <TeachersTable teachers={teachers} canManage={canManage} onAsk={setQuestion} />
      </ResourceListPage>
      {question && <TeacherDialogs question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}
