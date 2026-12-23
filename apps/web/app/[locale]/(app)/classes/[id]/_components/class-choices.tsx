import type { Route } from 'next';
import type { ReactNode } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/routing';

import type { ClassChoices } from './use-class-choices';

export const SELECT = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

/** Shows a form once there is something to choose from, never with lists that failed to load. */
export function WhenReady({ choices, children }: { choices: ClassChoices; children: ReactNode }) {
  if (choices.isError) {
    return (
      <ErrorRetry
        message="Impossible de charger les enseignants et les matières."
        onRetry={choices.refetch}
      />
    );
  }
  return choices.isReady ? <>{children}</> : <Skeleton className="h-24 w-full" />;
}

export function TeacherOptions({ teachers }: Pick<ClassChoices, 'teachers'>) {
  return (
    <>
      {teachers.map(({ id, firstName, lastName }) => (
        <option key={id} value={id}>
          {firstName} {lastName}
        </option>
      ))}
    </>
  );
}

export function SubjectOptions({ subjects }: Pick<ClassChoices, 'subjects'>) {
  return (
    <>
      {subjects.map(({ id, name, emoji }) => (
        <option key={id} value={name}>
          {emoji ? `${emoji} ${name}` : name}
        </option>
      ))}
    </>
  );
}

/** A primary school that has no subject for this level yet is shown where to add them. */
export function NoSubjectHint() {
  return (
    <p className="text-sm text-muted-foreground">
      Aucune matière n’est définie pour ce niveau.{' '}
      <Link
        href={'/settings/subjects' as Route}
        className="font-medium text-primary hover:underline"
      >
        Compléter les matières de l’école
      </Link>
    </p>
  );
}
