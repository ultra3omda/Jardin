import { useTranslations } from 'next-intl';

import { Illustration } from '@/components/ui/illustration';
import type { SceneName } from '@/lib/illustrations/catalogue';
import { cn } from '@/lib/utils';

import { Section } from './atoms/section';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

const PICTURE_WIDTH = 400;
const PICTURE_SIZES = '(min-width: 768px) 33vw, 100vw';

const ITEMS = [
  { key: 'kindergarten', picture: 'jardin-enfants' },
  { key: 'primary', picture: 'scene-classe' },
  { key: 'mixed', picture: 'cour-mixte' },
] as const satisfies ReadonlyArray<{ key: string; picture: SceneName }>;

/** The three kinds of school that Klasso speaks to: a morning in each, and its own words. */
export function SchoolSegments() {
  const t = useTranslations('landing.schoolSegments');
  return (
    <Section id="segments">
      <h2 className={SECTION_TITLE}>{t('title')}</h2>
      <p className={cn(SECTION_INTRO, 'max-w-2xl')}>{t('subtitle')}</p>
      <div className="mt-10 grid gap-12 md:grid-cols-3 md:gap-8">
        {ITEMS.map(({ key, picture }) => (
          <article key={key}>
            <Illustration
              name={picture}
              width={PICTURE_WIDTH}
              sizes={PICTURE_SIZES}
              className="aspect-[4/3] w-full rounded-2xl object-cover"
            />
            <h3 className="mt-5 text-2xl font-semibold text-foreground">
              {t(`items.${key}.name`)}
            </h3>
            <p className="mt-1 font-medium text-primary">{t(`items.${key}.ageRange`)}</p>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              {t(`items.${key}.description`)}
            </p>
          </article>
        ))}
      </div>
    </Section>
  );
}
