'use client';

import { matchesSearch } from '@ecole-saas/shared';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';

import { openFirst } from '@/components/accounts/open-first';
import { asksWithoutEmail, WITHOUT_EMAIL, withoutEmail } from '@/components/accounts/without-email';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listParentAccounts, type ParentAccount } from '@/lib/api/parents';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { shownAddress } from '@/lib/validation/account-address';

import { ParentCard } from './parent-card';
import { ParentDialogs, type ParentQuestion } from './parent-dialogs';

/** By name, by address or by phone. */
function searchParents(parents: ParentAccount[], typed: string): ParentAccount[] {
  return parents.filter(({ firstName, lastName, email, phone }) =>
    matchesSearch(`${firstName} ${lastName} ${shownAddress(email)} ${phone ?? ''}`, typed),
  );
}

/** Next.js wants a page that reads its address to say what to show until it can. */
export default function ParentsPage() {
  return (
    <Suspense>
      <Parents />
    </Suspense>
  );
}

function Parents() {
  const t = useSchoolTexts('parents');
  const role = useAuthStore((s) => s.user?.role);
  const canManage = role === 'SCHOOL_ADMIN' || role === 'SUPER_ADMIN';
  const { data, isLoading, isError, refetch } = useResource(
    ['parents', 'accounts'],
    listParentAccounts,
  );
  const [typed, setTyped] = useState('');
  const [question, setQuestion] = useState<ParentQuestion | null>(null);
  const isFiltered = asksWithoutEmail(useSearchParams());

  const parents = openFirst(data?.items ?? []);
  const unreachable = withoutEmail(parents);
  const listed = isFiltered ? unreachable : parents;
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
          {(isFiltered || unreachable.length > 0) && (
            <WithoutEmailFilter count={unreachable.length} isOn={isFiltered} />
          )}
          {isFiltered && unreachable.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('allHaveEmail')}</p>
          ) : (
            <Cards
              parents={searchParents(listed, typed)}
              typed={typed}
              canManage={canManage}
              onAsk={setQuestion}
            />
          )}
        </div>
      </ResourceListPage>
      {question && <ParentDialogs question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}

/** The address of the page says whether it is on: a link opens the page with it. */
function WithoutEmailFilter({ count, isOn }: { count: number; isOn: boolean }) {
  const t = useSchoolTexts('parents');
  return (
    <div className="space-y-1">
      <label className="flex w-fit items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="h-4 w-4 accent-primary"
          checked={isOn}
          onChange={({ target }) =>
            window.history.replaceState(
              null,
              '',
              target.checked ? WITHOUT_EMAIL : window.location.pathname,
            )
          }
        />
        {t('withoutEmail', { count })}
      </label>
      {isOn && count > 0 && (
        <p className="text-sm text-muted-foreground">{t('withoutEmailText')}</p>
      )}
    </div>
  );
}

interface CardsProps {
  parents: ParentAccount[];
  typed: string;
  canManage: boolean;
  onAsk: (question: ParentQuestion) => void;
}

function Cards({ parents, typed, canManage, onAsk }: CardsProps) {
  const t = useSchoolTexts('parents');
  const tCommon = useTranslations('common');
  if (parents.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('noneNamed', { text: typed })} {tCommon('checkSpelling')}
      </p>
    );
  }
  return (
    <ul aria-label={t('title')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {parents.map((parent) => (
        <ParentCard key={parent.id} parent={parent} canManage={canManage} onAsk={onAsk} />
      ))}
    </ul>
  );
}
