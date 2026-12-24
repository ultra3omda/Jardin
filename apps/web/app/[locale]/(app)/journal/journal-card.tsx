import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { MOODS, useUsualAnswers, wordsOf } from '@/components/journal/choices';
import { WrittenText } from '@/components/ui/written-text';
import { canBeShown } from '@/lib/api/classroom';
import type { DailyLog } from '@/lib/api/journal';
import { useFormats } from '@/lib/i18n/use-formats';

/** The day of one child, as their parents read it too. */
export function JournalCard({ entry, actions }: { entry: DailyLog; actions?: ReactNode }) {
  const t = useTranslations('journal');
  const tCommon = useTranslations('common');
  const usual = useUsualAnswers();
  const { mood, meals, nap, bathroom, activitiesNote } = entry;
  const facts = [
    { label: t('fields.meals'), value: meals && wordsOf(usual.meals, meals) },
    { label: t('fields.nap'), value: nap && wordsOf(usual.nap, nap) },
    { label: t('fields.bathroom'), value: bathroom },
    { label: t('fields.activities'), value: activitiesNote },
  ].filter(({ value }) => value);

  return (
    <article
      aria-label={entry.studentName}
      className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-navy-900">{entry.studentName}</h3>
        {mood && (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${MOODS[mood].tone}`}
          >
            <span aria-hidden="true">{MOODS[mood].emoji}</span> {t(`moods.${mood}`)}
          </span>
        )}
      </div>
      <JournalPhoto entry={entry} />
      {facts.length > 0 && (
        <dl className="space-y-1 text-sm text-ink-700">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex gap-1.5">
              <dt className="shrink-0 font-medium text-navy-700">{tCommon('label', { label })}</dt>
              <dd className="min-w-0 whitespace-pre-line break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {entry.generalNote && (
        <WrittenText className="text-sm text-ink-700">{entry.generalNote}</WrittenText>
      )}
      {actions && <div className="mt-auto flex gap-2 border-t pt-3">{actions}</div>}
    </article>
  );
}

function JournalPhoto({ entry: { photoUrl, studentName, date } }: { entry: DailyLog }) {
  const t = useTranslations('journal');
  const { longDay } = useFormats();
  if (!photoUrl || !canBeShown(photoUrl)) return null;
  return (
    // The full picture opens on its own, where it can be enlarged and kept.
    <a
      href={photoUrl}
      target="_blank"
      rel="noreferrer"
      className="block overflow-hidden rounded-lg"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known */}
      <img
        src={photoUrl}
        alt={t('photoOf', { name: studentName, day: longDay(date) })}
        loading="lazy"
        className="aspect-[4/3] w-full bg-paper-100 object-cover"
      />
    </a>
  );
}
