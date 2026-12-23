'use client';

import type { Route } from 'next';
import { useMemo } from 'react';

import { actionNames } from '@/components/audit/action-names';
import type { Words } from '@/components/audit/describe-trace';
import { JournalRow, JournalTable } from '@/components/audit/journal-table';
import { TraceDetails } from '@/components/audit/trace-details';
import { subjectOf } from '@/components/audit/trace-subject';
import { Link } from '@/i18n/routing';
import type { SchoolActivity, SchoolActivityPage } from '@/lib/api/school-activity';
import { useSchoolClock } from '@/lib/api/school-clock';
import { ROLE_NAMES } from '@/lib/school/role-names';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

const COLUMNS = ['Date', 'Personne', 'Action', 'Concerne'];

export function ActivityTable({ activity }: { activity: SchoolActivityPage }) {
  const { items, names } = activity;
  const terms = useSchoolTerms();
  const clock = useSchoolClock();
  const words = useMemo(() => ({ names, terms, clock }), [names, terms, clock]);
  const actions = actionNames(terms);
  return (
    <JournalTable label="Journal d'activité" columns={COLUMNS}>
      {items.map((entry) => {
        const name = actions[entry.action] ?? entry.action;
        const date = clock.show(entry.createdAt);
        return (
          <JournalRow
            key={entry.id}
            title={`${name}, ${date}`}
            cells={[
              <span key="date" className="whitespace-nowrap text-muted-foreground">
                {date}
              </span>,
              <Person key="person" actor={entry.actor} />,
              name,
              <Subject key="subject" entry={entry} words={words} />,
            ]}
            details={<TraceDetails trace={entry} words={words} ip={entry.ip} />}
          />
        );
      })}
    </JournalTable>
  );
}

function Person({ actor }: Pick<SchoolActivity, 'actor'>) {
  if (!actor) return <p className="font-medium">Klasso</p>;
  return (
    <>
      <p className="font-medium">{actor.name}</p>
      <p className="text-muted-foreground">{ROLE_NAMES[actor.role]}</p>
    </>
  );
}

function Subject({ entry, words }: { entry: SchoolActivity; words: Words }) {
  const subject = subjectOf(entry, words);
  if (!subject) return <span className="text-muted-foreground">—</span>;
  if (!subject.href) return <>{subject.text}</>;
  return (
    <Link
      href={subject.href as Route}
      className="font-medium text-primary underline underline-offset-4"
    >
      {subject.text}
    </Link>
  );
}
