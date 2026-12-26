'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { LongText } from '@/components/ui/long-text';
import { canBeShown } from '@/lib/api/classroom';
import type { Observation, ObservationCategory } from '@/lib/api/observations';
import { useFormats } from '@/lib/i18n/use-formats';

const CATEGORY_BADGE: Record<ObservationCategory, string> = {
  LANGAGE: 'bg-category-2 text-category-2-ink',
  MOTRICITE: 'bg-category-6 text-category-6-ink',
  SOCIAL: 'bg-category-3 text-category-3-ink',
  AUTONOMIE: 'bg-category-5 text-category-5-ink',
  COGNITIF: 'bg-category-1 text-category-1-ink',
  ARTISTIQUE: 'bg-category-4 text-category-4-ink',
  AUTRE: 'bg-category-8 text-category-8-ink',
};

/** One observation, as the parents read it. The staff gets what it can do in `children`. */
export function ObservationCard({
  observation,
  children,
}: {
  observation: Observation;
  children?: ReactNode;
}) {
  const { title, category, studentName, authorName, content, observedAt } = observation;
  const t = useTranslations('observations');
  const { dayOf, list, time } = useFormats();
  const at = [dayOf(observedAt, { dateStyle: 'long' }), time(observedAt)];
  return (
    <article
      aria-label={title}
      className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 break-words font-semibold text-navy-900">{title}</h2>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${CATEGORY_BADGE[category]}`}
        >
          {t(`categories.${category}`)}
        </span>
      </div>
      <div>
        <p className="text-sm font-medium">{studentName}</p>
        <p className="text-xs text-muted-foreground">
          {list(authorName ? [...at, authorName] : at)}
        </p>
      </div>
      <LongText text={content} about={title} className="text-sm text-ink-700" />
      <ObservationMedia observation={observation} />
      {children && <div className="mt-auto space-y-3 border-t pt-3">{children}</div>}
    </article>
  );
}

/** Each opens on its own, where it can be enlarged and kept. */
function ObservationMedia({ observation: { title, media } }: { observation: Observation }) {
  const t = useTranslations('observations');
  const shown = media.filter(({ url }) => canBeShown(url));
  if (shown.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {shown.map(({ id, kind, url }, index) => (
        <li key={id}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border bg-paper-100 text-center text-xs font-medium text-navy-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {kind === 'PHOTO' ? (
              // eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known
              <img
                src={url}
                alt={t('photo', { number: index + 1, title })}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              t('openFilm', { number: index + 1 })
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
