'use client';

import { Search } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useDeferredValue, useMemo, useState } from 'react';

import { openFirst } from '@/components/accounts/open-first';
import { asksWithoutEmail, WITHOUT_EMAIL, withoutEmail } from '@/components/accounts/without-email';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listParentAccounts } from '@/lib/api/parents';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ParentCards } from './parent-cards';
import { ParentDialogs, type ParentQuestion } from './parent-dialogs';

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
  // The field shows each key at once; the cards follow when the browser has the time.
  const searched = useDeferredValue(typed);
  const [question, setQuestion] = useState<ParentQuestion | null>(null);
  const isFiltered = asksWithoutEmail(useSearchParams());

  const parents = useMemo(() => openFirst(data?.items ?? []), [data]);
  const unreachable = useMemo(() => withoutEmail(parents), [parents]);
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
          <div className="relative w-full sm:w-80">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              placeholder={t('searchBy')}
              aria-label={t('search')}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              className="ps-10"
            />
          </div>
          {(isFiltered || unreachable.length > 0) && (
            <WithoutEmailFilter count={unreachable.length} isOn={isFiltered} />
          )}
          {isFiltered && unreachable.length === 0 ? (
            <p className="text-base text-muted-foreground">{t('allHaveEmail')}</p>
          ) : (
            <ParentCards
              // Another list, or another search, starts again at the first cards.
              key={`${isFiltered} ${searched}`}
              parents={isFiltered ? unreachable : parents}
              searched={searched}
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
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm text-foreground">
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
