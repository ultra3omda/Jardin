'use client';

import type { Route } from 'next';
import { useId, useMemo, useState } from 'react';

import { actionNames } from '@/components/audit/action-names';
import type { Words } from '@/components/audit/describe-trace';
import { TraceDetails } from '@/components/audit/trace-details';
import { subjectOf } from '@/components/audit/trace-subject';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { SchoolActivity, SchoolActivityPage } from '@/lib/api/school-activity';
import { useSchoolClock } from '@/lib/api/school-clock';
import { ROLE_NAMES } from '@/lib/school/role-names';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

const COLUMNS = ['Date', 'Personne', 'Action', 'Concerne', 'Détails'];
const CELL = 'px-4 py-3 align-top';

export function ActivityTable({ activity }: { activity: SchoolActivityPage }) {
  const { items, names } = activity;
  const terms = useSchoolTerms();
  const clock = useSchoolClock();
  const words = useMemo(() => ({ names, terms, clock }), [names, terms, clock]);
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table aria-label="Journal d'activité" className="w-full text-sm">
        <thead>
          <tr className="border-b">
            {COLUMNS.map((column) => (
              <th
                key={column}
                scope="col"
                className="px-4 py-3 text-start font-medium text-muted-foreground"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((entry) => (
            <ActivityRow key={entry.id} entry={entry} words={words} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ActivityRow({ entry, words }: { entry: SchoolActivity; words: Words }) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();
  const { action, actor, createdAt, ip } = entry;
  const name = actionNames(words.terms)[action] ?? action;
  const date = words.clock.show(createdAt);
  const title = `Détails : ${name}, ${date}`;
  return (
    <>
      <tr className="border-b last:border-0">
        <td className={`${CELL} whitespace-nowrap text-muted-foreground`}>{date}</td>
        <td className={CELL}>
          {actor ? (
            <>
              <p className="font-medium">{actor.name}</p>
              <p className="text-muted-foreground">{ROLE_NAMES[actor.role]}</p>
            </>
          ) : (
            <p className="font-medium">Klasso</p>
          )}
        </td>
        <td className={CELL}>{name}</td>
        <td className={CELL}>
          <Subject entry={entry} words={words} />
        </td>
        <td className="px-4 py-1.5 align-top">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={isOpen}
            aria-controls={detailsId}
            aria-label={title}
            onClick={() => setIsOpen(!isOpen)}
          >
            Détails
          </Button>
        </td>
      </tr>
      {isOpen && (
        <tr id={detailsId} className="border-b bg-paper-50 last:border-0">
          <td colSpan={COLUMNS.length} className="p-4">
            <div role="region" aria-label={title}>
              <TraceDetails trace={entry} words={words} ip={ip} />
            </div>
          </td>
        </tr>
      )}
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
