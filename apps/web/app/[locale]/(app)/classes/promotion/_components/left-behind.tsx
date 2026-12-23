import type { Route } from 'next';
import { useId } from 'react';

import { Link } from '@/i18n/routing';
import type { LeftBehindPupil, LeftBehindReason } from '@/lib/api/class-promotion';
import { countStudents } from '@/lib/school/count-students';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

const REASONS: [LeftBehindReason, string][] = [
  ['NO_CLASS', 'Sans classe'],
  ['CLASS_DELETED', 'Dans une classe supprimée'],
  ['CLASS_IGNORED', 'Dans une classe ignorée'],
  ['OTHER_YEAR', 'Dans une classe d’une autre année'],
];

interface Props {
  pupils: readonly LeftBehindPupil[];
  toYear: string;
}

/** Those nobody would call in September: in no class of the new year, and not gone either. */
export function LeftBehind({ pupils, toYear }: Props) {
  const id = useId();
  const terms = useSchoolTerms();
  if (pupils.length === 0) return null;

  return (
    <section
      aria-labelledby={id}
      className="space-y-3 rounded-md border border-ambre-300 bg-accent px-4 py-3 text-sm text-accent-foreground"
    >
      <h3 id={id} className="font-semibold">
        {countStudents(pupils.length, terms)} {pupils.length > 1 ? 'ne seront' : 'ne sera'} dans
        aucune classe de {toYear}
      </h3>
      {REASONS.map(([reason, label]) => (
        <Group key={reason} label={label} pupils={pupils.filter((p) => p.reason === reason)} />
      ))}
    </section>
  );
}

function Group({ label, pupils }: { label: string; pupils: readonly LeftBehindPupil[] }) {
  if (pupils.length === 0) return null;
  return (
    <div>
      <p className="font-medium">
        {label} ({pupils.length})
      </p>
      <ul className="mt-1 flex max-h-40 flex-wrap gap-x-4 gap-y-1 overflow-y-auto">
        {pupils.map(({ studentId, firstName, lastName, className }) => (
          <li key={studentId}>
            {/* In another tab: leaving the page would lose the choices already made. */}
            <Link
              href={`/students/${studentId}` as Route}
              target="_blank"
              className="underline underline-offset-2"
            >
              {firstName} {lastName}
              <span className="sr-only"> (nouvel onglet)</span>
            </Link>
            {className && ` (${className})`}
          </li>
        ))}
      </ul>
    </div>
  );
}
