'use client';

import { useTranslations } from 'next-intl';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import type { MyChild } from '@/lib/api/students';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { NothingYet, Panel } from './panel';
import { useMyChildren } from './use-my-children';

/** The way of a parent to the page of each of their children. */
export function ChildrenPanel() {
  const t = useTranslations('home');
  const { data: children, isError, refetch } = useMyChildren(true);

  return (
    <Panel title={t('figures.children')}>
      {!children && isError ? (
        <ErrorRetry message={t('children.notLoaded')} onRetry={refetch} />
      ) : !children ? (
        <Skeleton className="h-14" />
      ) : children.length === 0 ? (
        <NothingYet>{t('children.none')}</NothingYet>
      ) : (
        <ul className="flex flex-wrap gap-3">
          {children.map((child) => (
            <li key={child.id}>
              <ChildLink child={child} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ChildLink({ child: { id, firstName, lastName, className } }: { child: MyChild }) {
  const t = useSchoolTexts('students');
  return (
    <Link
      href={`/children/${id}`}
      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-2 transition hover:border-pink-200 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <span
        aria-hidden="true"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-pink-100 text-sm font-semibold text-pink-700"
      >
        {`${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase()}
      </span>
      <span>
        <span className="block text-sm font-medium text-ink-900">
          {firstName} {lastName}
        </span>
        <span className="block text-xs text-ink-500">{className ?? t('withoutClass')}</span>
      </span>
    </Link>
  );
}
