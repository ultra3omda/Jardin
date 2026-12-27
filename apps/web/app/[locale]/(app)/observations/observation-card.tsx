'use client';

import {
  Brain,
  Clapperboard,
  Footprints,
  HandHelping,
  MessageSquare,
  Palette,
  Shapes,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Surface } from '@/components/ui/card';
import { LongText } from '@/components/ui/long-text';
import { canBeShown } from '@/lib/api/classroom';
import type { Observation, ObservationCategory } from '@/lib/api/observations';
import { useFormats } from '@/lib/i18n/use-formats';

/** A domain is not a status: a line icon and its name, never a colour of its own. */
const CATEGORY_ICONS: Record<ObservationCategory, LucideIcon> = {
  LANGAGE: MessageSquare,
  MOTRICITE: Footprints,
  SOCIAL: Users,
  AUTONOMIE: HandHelping,
  COGNITIF: Brain,
  ARTISTIQUE: Palette,
  AUTRE: Shapes,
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
  const CategoryIcon = CATEGORY_ICONS[category];
  return (
    <Surface asChild>
      <article aria-label={title} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="min-w-0 break-words text-base font-semibold leading-6 text-foreground">
            {title}
          </h2>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-sm bg-sunken px-2 py-1 text-xs font-semibold text-muted-foreground">
            <CategoryIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {t(`categories.${category}`)}
          </span>
        </div>
        <div>
          <p className="break-words text-sm font-medium text-foreground">{studentName}</p>
          <p className="text-sm text-muted-foreground">
            {list(authorName ? [...at, authorName] : at)}
          </p>
        </div>
        <LongText text={content} about={title} className="text-sm text-foreground" />
        <ObservationMedia observation={observation} />
        {children && (
          <div className="mt-auto space-y-3 border-t border-hairline pt-4">{children}</div>
        )}
      </article>
    </Surface>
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
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-hairline bg-sunken text-center text-xs font-semibold text-primary ring-offset-background hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
              <>
                <Clapperboard className="h-5 w-5" aria-hidden="true" />
                {t('openFilm', { number: index + 1 })}
              </>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
