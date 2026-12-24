'use client';

import { matchesSearch } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { openFirst } from '@/components/accounts/open-first';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listParentAccounts, type ParentAccount } from '@/lib/api/parents';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ParentCard } from './parent-card';
import { ParentDialogs, type ParentQuestion } from './parent-dialogs';

/** By name, by address or by phone. */
function searchParents(parents: ParentAccount[], typed: string): ParentAccount[] {
  return parents.filter(({ firstName, lastName, email, phone }) =>
    matchesSearch(`${firstName} ${lastName} ${email} ${phone ?? ''}`, typed),
  );
}

export default function ParentsPage() {
  const t = useSchoolTexts('parents');
  const tCommon = useTranslations('common');
  const role = useAuthStore((s) => s.user?.role);
  const canManage = role === 'SCHOOL_ADMIN' || role === 'SUPER_ADMIN';
  const { data, isLoading, isError, refetch } = useResource(
    ['parents', 'accounts'],
    listParentAccounts,
  );
  const [typed, setTyped] = useState('');
  const [question, setQuestion] = useState<ParentQuestion | null>(null);

  const parents = openFirst(data?.items ?? []);
  const found = searchParents(parents, typed);
  const add = { label: t('add'), onClick: () => setQuestion({ kind: 'create' }) };

  return (
    <>
      <ResourceListPage
        title={t('title')}
        description={t('intro')}
        action={canManage && <Button onClick={add.onClick}>{add.label}</Button>}
        isLoading={isLoading}
        isError={isError}
        isEmpty={parents.length === 0}
        onRetry={refetch}
        errorMessage={t('notLoaded')}
        emptyTitle={t('none')}
        emptyDescription={t('noneText')}
        emptyAction={canManage ? add : undefined}
        skeletonCols={3}
      >
        <div className="space-y-4">
          <Input
            type="search"
            placeholder={t('searchBy')}
            aria-label={t('search')}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            className="max-w-sm"
          />
          {found.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('noneNamed', { text: typed })} {tCommon('checkSpelling')}
            </p>
          ) : (
            <ul aria-label={t('title')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {found.map((parent) => (
                <ParentCard
                  key={parent.id}
                  parent={parent}
                  canManage={canManage}
                  onAsk={setQuestion}
                />
              ))}
            </ul>
          )}
        </div>
      </ResourceListPage>
      {question && <ParentDialogs question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}
