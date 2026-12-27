'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

import { StatusIcon } from '@/components/ui/status-icon';
import { Link } from '@/i18n/routing';
import type { LeftBehindPupil, LeftBehindReason } from '@/lib/api/class-promotion';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

const REASONS: LeftBehindReason[] = ['NO_CLASS', 'CLASS_DELETED', 'CLASS_IGNORED', 'OTHER_YEAR'];

interface Props {
  pupils: readonly LeftBehindPupil[];
  toYear: string;
}

/** Those nobody would call in September: in no class of the new year, and not gone either. */
export function LeftBehind({ pupils, toYear }: Props) {
  const id = useId();
  const t = useSchoolTexts('promotion');
  if (pupils.length === 0) return null;

  return (
    // The look of a `Notice` to watch, with a title of its own: it is a part of the page.
    <section
      aria-labelledby={id}
      className="flex items-start gap-3 rounded-md bg-caution-soft px-4 py-3 text-sm text-caution"
    >
      <StatusIcon role="caution" className="h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1 space-y-3">
        <h3 id={id} className="font-semibold">
          {t('leftBehind', { count: pupils.length, year: toYear })}
        </h3>
        {REASONS.map((reason) => (
          <Group
            key={reason}
            label={t(`reasons.${reason}`)}
            pupils={pupils.filter((pupil) => pupil.reason === reason)}
          />
        ))}
      </div>
    </section>
  );
}

function Group({ label, pupils }: { label: string; pupils: readonly LeftBehindPupil[] }) {
  const t = useTranslations('common');
  if (pupils.length === 0) return null;
  return (
    <div>
      <p className="font-medium tabular-nums">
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
              <span className="sr-only"> {t('newTab')}</span>
            </Link>
            {className && ` (${className})`}
          </li>
        ))}
      </ul>
    </div>
  );
}
