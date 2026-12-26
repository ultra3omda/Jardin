'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { BackLink } from '@/components/ui/back-link';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PAGE_TITLE_CLASS } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Tabs, type TabDef } from '@/components/ui/tabs';
import { getMyChildren, type MyChild } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';
import { cn } from '@/lib/utils';

import { AttendancePanel, GradesPanel, OverviewPanel } from './child-panels';

type TabId = 'overview' | 'grades' | 'attendance';

/** One of the children of the parent who is signed in. */
export function ChildDetail({ id }: { id: string }) {
  const t = useTranslations('children');
  const tCommon = useTranslations('common');
  const { data, isError, refetch } = useResource(['students', 'my-children'], getMyChildren);

  if (isError) {
    return <ErrorRetry message={t('oneNotLoaded')} onRetry={refetch} />;
  }
  if (!data) return <TableSkeleton rows={4} cols={2} />;

  const child = data.find((one) => one.id === id);
  if (!child) {
    return (
      <div className="space-y-4">
        <BackLink href="/dashboard" label={tCommon('back')} />
        <p className="rounded-lg border border-hairline bg-card px-4 py-12 text-center text-base text-muted-foreground">
          {t('notFound')}
        </p>
      </div>
    );
  }
  return <ChildPage child={child} />;
}

/** The child: who they are, then what the school tells of them, by tabs. */
function ChildPage({ child }: { child: MyChild }) {
  const t = useTranslations('children');
  const tMarks = useTranslations('marks');
  const tStudents = useSchoolTexts('students');
  const isKindergarten = useIsKindergarten();
  const [active, setActive] = useState<TabId>('overview');
  const name = `${child.firstName} ${child.lastName}`;
  const grades: TabDef[] = isKindergarten ? [] : [{ id: 'grades', label: tMarks('title') }];
  const tabs: TabDef[] = [
    { id: 'overview', label: t('info') },
    ...grades,
    { id: 'attendance', label: t('attendance') },
  ];

  return (
    <div className="space-y-6">
      <BackLink href="/dashboard" label={t('mine')} />
      <header className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
        >
          {`${child.firstName[0] ?? ''}${child.lastName[0] ?? ''}`.toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className={cn(PAGE_TITLE_CLASS, 'break-words')}>{name}</h1>
          <p className="mt-1 text-base leading-6 text-muted-foreground">
            {child.className ?? tStudents('withoutClass')}
          </p>
        </div>
      </header>
      <Tabs label={name} tabs={tabs} active={active} onChange={(tab) => setActive(tab as TabId)}>
        <div className="pt-4">
          {active === 'overview' && <OverviewPanel />}
          {active === 'grades' && <GradesPanel child={child} />}
          {active === 'attendance' && <AttendancePanel child={child} />}
        </div>
      </Tabs>
    </div>
  );
}
