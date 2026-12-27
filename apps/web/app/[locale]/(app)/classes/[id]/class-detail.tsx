'use client';

import { BookOpen } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { DetailPage } from '@/components/crud/detail-page';
import { BackLink } from '@/components/ui/back-link';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { getClass, type SchoolClass } from '@/lib/api/classes';
import { ApiError } from '@/lib/api/http';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useSubjects } from '@/lib/school/use-subjects';

import { ClassRoster } from './_components/class-roster';
import { ClassTeachers } from './_components/class-teachers';
import { ClassTimetable } from './_components/class-timetable';
import { Section } from './_components/section';

const NOT_FOUND = 404;

/** V4 — one class: its pupils, who teaches it and its week. */
export function ClassDetail({ id }: { id: string }) {
  const t = useSchoolTexts('classes');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const { list } = useFormats();
  const canManage = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const {
    data: schoolClass,
    isLoading,
    error,
    refetch,
  } = useResource(['classes', 'detail', id], (token) => getClass(token, id));

  if (isLoading) return <TableSkeleton rows={6} cols={3} />;
  if (!schoolClass) {
    return error instanceof ApiError && error.status === NOT_FOUND ? (
      <div className="space-y-4">
        <BackLink href="/classes" label={t('all')} />
        <p className="text-base text-muted-foreground">{t('notFound')}</p>
      </div>
    ) : (
      <ErrorRetry message={t('singleNotLoaded')} onRetry={refetch} />
    );
  }

  return (
    <DetailPage
      backHref="/classes"
      backLabel={t('all')}
      title={schoolClass.name}
      subtitle={list([
        tCommon('labelled', { label: tField('level'), value: schoolClass.level }),
        t('ofYear', { year: schoolClass.schoolYear }),
      ])}
    >
      <TaughtSubjects schoolClass={schoolClass} />
      <ClassRoster classId={schoolClass.id} />
      <ClassTeachers schoolClass={schoolClass} canManage={canManage} />
      <ClassTimetable schoolClass={schoolClass} canManage={canManage} />
    </DetailPage>
  );
}

/** What the class is taught, from its lessons and from the subjects given to its teachers. */
function TaughtSubjects({ schoolClass }: { schoolClass: SchoolClass }) {
  const t = useSchoolTexts('classes');
  const locale = useLocale();
  const { data: subjects = [] } = useSubjects();
  const emojiByName = new Map(subjects.map(({ name, emoji }) => [name, emoji]));
  // Somebody who has the whole class is assigned a role, not a subject.
  const assigned = (schoolClass.teachers ?? [])
    .map(({ subject }) => subject)
    .filter((name) => emojiByName.has(name));
  const taught = (schoolClass.timeSlots ?? []).map(({ subject }) => subject);
  const names = [...new Set([...assigned, ...taught])].sort((a, b) => a.localeCompare(b, locale));

  if (names.length === 0) return null;
  return (
    <Section title={t('taught')}>
      <ul className="flex flex-wrap gap-2">
        {names.map((name) => (
          // A subject is a category, not a status: a picture and a word on a sunken background.
          <li
            key={name}
            className="inline-flex min-h-8 items-center gap-2 rounded-full bg-sunken px-3 text-sm font-medium text-foreground"
          >
            {/* The picture the school chose for it, or the book of all subjects. */}
            {emojiByName.get(name) ? (
              <span aria-hidden="true">{emojiByName.get(name)}</span>
            ) : (
              <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            {name}
          </li>
        ))}
      </ul>
    </Section>
  );
}
