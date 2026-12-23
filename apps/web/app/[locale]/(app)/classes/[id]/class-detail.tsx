'use client';

import type { Route } from 'next';

import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { Link } from '@/i18n/routing';
import { getClass, type SchoolClass } from '@/lib/api/classes';
import { ApiError } from '@/lib/api/http';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { ClassRoster } from './_components/class-roster';
import { ClassTeachers } from './_components/class-teachers';
import { ClassTimetable } from './_components/class-timetable';
import { Section } from './_components/section';
import { useSubjects } from './_components/use-class-choices';

const NOT_FOUND = 404;

/** V4 — one class: its pupils, who teaches it and its week. */
export function ClassDetail({ id }: { id: string }) {
  const terms = useSchoolTerms();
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
      <p className="text-sm text-muted-foreground">{terms.class} introuvable.</p>
    ) : (
      <ErrorRetry
        message={`Impossible de charger ${terms.isKindergarten ? 'le groupe' : 'la classe'}.`}
        onRetry={refetch}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <header>
        <Link href={'/classes' as Route} className="text-sm text-primary hover:underline">
          ← {terms.isKindergarten ? 'Tous les groupes' : 'Toutes les classes'}
        </Link>
        <h1 className="mt-2 font-display text-2xl font-medium tracking-tight sm:text-3xl">
          {schoolClass.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {terms.level} {schoolClass.level} · Année {schoolClass.schoolYear}
        </p>
      </header>
      <TaughtSubjects schoolClass={schoolClass} />
      <ClassRoster classId={schoolClass.id} />
      <ClassTeachers schoolClass={schoolClass} canManage={canManage} />
      <ClassTimetable schoolClass={schoolClass} canManage={canManage} />
    </div>
  );
}

/** What the class is taught, from its lessons and from the subjects given to its teachers. */
function TaughtSubjects({ schoolClass }: { schoolClass: SchoolClass }) {
  const { isKindergarten } = useSchoolTerms();
  const { data: subjects = [] } = useSubjects();
  const emojiByName = new Map(subjects.map(({ name, emoji }) => [name, emoji]));
  // Somebody who has the whole class is assigned a role, "Enseignant principal", not a subject.
  const assigned = (schoolClass.teachers ?? [])
    .map(({ subject }) => subject)
    .filter((name) => emojiByName.has(name));
  const taught = (schoolClass.timeSlots ?? []).map(({ subject }) => subject);
  const names = [...new Set([...assigned, ...taught])].sort((a, b) => a.localeCompare(b, 'fr'));

  if (names.length === 0) return null;
  return (
    <Section title={isKindergarten ? 'Activités' : 'Matières enseignées'}>
      <ul className="flex flex-wrap gap-2">
        {names.map((name) => (
          <li key={name} className="rounded-full border bg-card px-3 py-1 text-sm">
            <span aria-hidden="true">{emojiByName.get(name) ?? '📘'}</span> {name}
          </li>
        ))}
      </ul>
    </Section>
  );
}
