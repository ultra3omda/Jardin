'use client';

import { useState } from 'react';

import { openFirst } from '@/components/accounts/open-first';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { listTeacherAccounts } from '@/lib/api/teachers';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { TeacherDialogs, type TeacherQuestion } from './teacher-dialogs';
import { TeachersTable } from './teachers-table';

export default function TeachersPage() {
  const t = useSchoolTexts('teachers');
  const tFields = useSchoolTexts('fields');
  const role = useAuthStore((s) => s.user?.role);
  const canManage = role === 'SCHOOL_ADMIN' || role === 'SUPER_ADMIN';
  const { data, isLoading, isError, refetch } = useResource(
    ['teachers', 'accounts'],
    listTeacherAccounts,
  );
  const [question, setQuestion] = useState<TeacherQuestion | null>(null);

  const teachers = openFirst(data?.items ?? []);
  const add = { label: t('add'), onClick: () => setQuestion({ kind: 'create' }) };

  return (
    <>
      <ResourceListPage
        title={tFields('teachers')}
        description={t('intro')}
        action={canManage && <Button onClick={add.onClick}>{add.label}</Button>}
        isLoading={isLoading}
        isError={isError}
        isEmpty={teachers.length === 0}
        onRetry={refetch}
        errorMessage={t('notLoaded')}
        emptyTitle={t('none')}
        emptyDescription={canManage ? t('noneText') : undefined}
        emptyAction={canManage ? add : undefined}
        skeletonCols={canManage ? 5 : 4}
      >
        <TeachersTable teachers={teachers} canManage={canManage} onAsk={setQuestion} />
      </ResourceListPage>
      {question && <TeacherDialogs question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}
