'use client';

import { formatDateTimeIn } from '@ecole-saas/shared';
import type { ReactNode } from 'react';

import { canBeShown, useSchoolTimeZone } from '@/lib/api/classroom';
import {
  OBSERVATION_CATEGORY_LABELS,
  type Observation,
  type ObservationCategory,
} from '@/lib/api/observations';

const CATEGORY_BADGE: Record<ObservationCategory, string> = {
  LANGAGE: 'bg-sky-100 text-sky-800',
  MOTRICITE: 'bg-emerald-100 text-emerald-800',
  SOCIAL: 'bg-violet-100 text-violet-800',
  AUTONOMIE: 'bg-amber-100 text-amber-800',
  COGNITIF: 'bg-indigo-100 text-indigo-800',
  ARTISTIQUE: 'bg-rose-100 text-rose-800',
  AUTRE: 'bg-slate-100 text-slate-800',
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
  const at = formatDateTimeIn(useSchoolTimeZone(), new Date(observedAt), 'fr', {
    dateStyle: 'long',
    timeStyle: 'short',
  });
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
          {OBSERVATION_CATEGORY_LABELS[category]}
        </span>
      </div>
      <div>
        <p className="text-sm font-medium">{studentName}</p>
        <p className="text-xs text-muted-foreground">
          {[at, authorName].filter(Boolean).join(' · ')}
        </p>
      </div>
      <p className="whitespace-pre-line break-words text-sm text-ink-700">{content}</p>
      <ObservationMedia observation={observation} />
      {children && <div className="mt-auto space-y-3 border-t pt-3">{children}</div>}
    </article>
  );
}

/** Each opens on its own, where it can be enlarged and kept. */
function ObservationMedia({ observation: { title, media } }: { observation: Observation }) {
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
                alt={`Photo ${index + 1} : ${title}`}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              `Voir le film ${index + 1}`
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
