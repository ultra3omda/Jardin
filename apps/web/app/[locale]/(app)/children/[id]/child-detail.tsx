'use client';

import { useTranslations } from 'next-intl';

import { DetailPage } from '@/components/crud/detail-page';
import { BackLink } from '@/components/ui/back-link';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { getMyChildren } from '@/lib/api/students';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';

import { AttendancePanel, GradesPanel, OverviewPanel } from './child-panels';

/** One of the children of the parent who is signed in. */
export function ChildDetail({ id }: { id: string }) {
  const t = useTranslations('children');
  const tCommon = useTranslations('common');
  const tMarks = useTranslations('marks');
  const tStudents = useSchoolTexts('students');
  const isKindergarten = useIsKindergarten();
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
        <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
          {t('notFound')}
        </div>
      </div>
    );
  }

  const initials = `${child.firstName[0] ?? ''}${child.lastName[0] ?? ''}`.toUpperCase();
  return (
    <DetailPage
      backHref="/dashboard"
      backLabel={t('mine')}
      title={`${child.firstName} ${child.lastName}`}
      subtitle={child.className ?? tStudents('withoutClass')}
      avatar={{ initials, className: 'bg-pink-100 text-pink-700' }}
      tabs={[
        { id: 'overview', label: t('info') },
        ...(isKindergarten ? [] : [{ id: 'grades', label: tMarks('title') }]),
        { id: 'attendance', label: t('attendance') },
      ]}
      panels={{
        overview: <OverviewPanel />,
        grades: <GradesPanel child={child} />,
        attendance: <AttendancePanel child={child} />,
      }}
    />
  );
}
