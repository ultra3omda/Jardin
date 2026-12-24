'use client';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';
import type { MyChild } from '@/lib/api/students';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { NothingYet, Panel } from './panel';
import { useMyChildren } from './use-my-children';

/** The way of a parent to the page of each of their children. */
export function ChildrenPanel() {
  const { data: children, isError, refetch } = useMyChildren(true);

  return (
    <Panel title="Mes enfants">
      {!children && isError ? (
        <ErrorRetry message="Impossible de charger la liste de vos enfants." onRetry={refetch} />
      ) : !children ? (
        <Skeleton className="h-14" />
      ) : children.length === 0 ? (
        <NothingYet>
          Aucun enfant n’est rattaché à votre compte. Demandez à l’établissement de le faire.
        </NothingYet>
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
  const terms = useSchoolTerms();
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
        <span className="block text-xs text-ink-500">
          {className ?? `Sans ${terms.class.toLowerCase()}`}
        </span>
      </span>
    </Link>
  );
}
