'use client';

import type { ReactNode } from 'react';

import { ErrorRetry } from '@/components/ui/error-retry';
import { Skeleton } from '@/components/ui/skeleton';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import type { ClassChoices } from './use-class-choices';

/** Shows a form once there is something to choose from, never with lists that failed to load. */
export function WhenReady({ choices, children }: { choices: ClassChoices; children: ReactNode }) {
  const t = useSchoolTexts('classes');
  if (choices.isError) {
    return <ErrorRetry message={t('choicesNotLoaded')} onRetry={choices.refetch} />;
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

/** A list of the browser takes no icon: a subject keeps the picture its school chose for it. */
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
