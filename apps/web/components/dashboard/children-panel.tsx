'use client';

import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Surface } from '@/components/ui/card';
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
    <Panel title={t('figures.children')} isPlain>
      {!children && isError ? (
        <ErrorRetry message={t('children.notLoaded')} onRetry={refetch} />
      ) : !children ? (
        <Skeleton className="h-16" />
      ) : children.length === 0 ? (
        <NothingYet>{t('children.none')}</NothingYet>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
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

/** A card that opens the page of the child: a line of 64 pixels for a parent on a phone. */
function ChildLink({ child: { id, firstName, lastName, className } }: { child: MyChild }) {
  const t = useSchoolTexts('students');
  return (
    <Surface asChild interactive padding="none">
      <Link href={`/children/${id}`} className="flex min-h-16 items-center gap-3 px-4 py-3">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
        >
          {`${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words text-base font-medium text-foreground">
            {firstName} {lastName}
          </span>
          <span className="block text-sm text-muted-foreground">
            {className ?? t('withoutClass')}
          </span>
        </span>
        <ChevronRight
          className="h-5 w-5 shrink-0 text-muted-foreground rtl:rotate-180"
          aria-hidden="true"
        />
      </Link>
    </Surface>
  );
}
