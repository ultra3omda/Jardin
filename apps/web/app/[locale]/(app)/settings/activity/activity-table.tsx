'use client';

import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { actionName } from '@/components/audit/action-names';
import type { Words } from '@/components/audit/describe-trace';
import { JournalDate, JournalRow, JournalTable } from '@/components/audit/journal-table';
import type { JournalTexts } from '@/components/audit/journal-texts';
import { TraceDetails } from '@/components/audit/trace-details';
import { subjectOf } from '@/components/audit/trace-subject';
import { useWords } from '@/components/audit/use-words';
import { Link } from '@/i18n/routing';
import type { SchoolActivity, SchoolActivityPage } from '@/lib/api/school-activity';

export function ActivityTable({ activity: { items, names } }: { activity: SchoolActivityPage }) {
  const words = { ...useWords(), names };
  const { t, formats } = words;
  return (
    <JournalTable label={t('title')} columns={[t('date'), t('person'), t('action'), t('about')]}>
      {items.map((entry) => {
        const name = actionName(entry.action, t);
        const date = formats.moment(entry.createdAt);
        return (
          <JournalRow
            key={entry.id}
            action={name}
            date={date}
            cells={[
              <JournalDate key="date">{date}</JournalDate>,
              <Person key="person" actor={entry.actor} t={t} />,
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

function Person({ actor, t }: Pick<SchoolActivity, 'actor'> & { t: JournalTexts }) {
  const tCommon = useTranslations('common');
  if (!actor) return <p className="font-medium">{tCommon('appName')}</p>;
  return (
    <>
      <p className="font-medium">{actor.name}</p>
      <p className="text-muted-foreground">{t(`words.${actor.role}`)}</p>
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
