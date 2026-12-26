import { useTranslations } from 'next-intl';

import { Illustration } from '@/components/ui/illustration';
import type { SpotName } from '@/lib/illustrations/catalogue';
import { cn } from '@/lib/utils';

import { Section } from './atoms/section';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

const PICTURE_WIDTH = 176;

const ITEMS = [
  { key: 'kindergarten', picture: 'journal-en-attente' },
  { key: 'primary', picture: 'aucune-note' },
  { key: 'mixed', picture: 'ecole-prete' },
] as const satisfies ReadonlyArray<{ key: string; picture: SpotName }>;

/** The three kinds of school that Klasso speaks to, each with the words of its own. */
export function SchoolSegments() {
  const t = useTranslations('landing.schoolSegments');
  return (
    <Section id="segments">
      <h2 className={SECTION_TITLE}>{t('title')}</h2>
      <p className={cn(SECTION_INTRO, 'max-w-2xl')}>{t('subtitle')}</p>
      <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
        {ITEMS.map(({ key, picture }) => (
          <article key={key} className="flex gap-5 md:block">
            <Illustration
              name={picture}
              width={PICTURE_WIDTH}
              className="w-24 shrink-0 self-start sm:w-32 md:w-44"
            />
            <div className="md:mt-4">
              <h3 className="text-xl font-semibold text-foreground">{t(`items.${key}.name`)}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t(`items.${key}.ageRange`)}</p>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                {t(`items.${key}.description`)}
              </p>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
