import { useTranslations } from 'next-intl';
import Image from 'next/image';

import { Eyebrow } from './atoms/eyebrow';
import { Section } from './atoms/section';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

const ITEMS = [
  { key: 'kindergarten', icon: '/landing/icons/seedling.svg' },
  { key: 'primary', icon: '/landing/icons/book-crescent.svg' },
  { key: 'mixed', icon: '/landing/icons/buildings.svg' },
] as const;

export function SchoolSegments() {
  const t = useTranslations('landing.schoolSegments');
  return (
    <Section id="segments">
      <div className="mx-auto max-w-2xl text-center">
        <Eyebrow className="mb-4 justify-center">{t('eyebrow')}</Eyebrow>
        <h2 className={SECTION_TITLE}>{t('title')}</h2>
        <p className={SECTION_INTRO}>{t('subtitle')}</p>
      </div>
      <div className="mt-14 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {ITEMS.map(({ key, icon }) => (
          <article key={key} className="rounded-lg border border-hairline bg-card p-6 sm:p-8">
            <div className="flex h-14 w-14 items-center justify-center rounded-md bg-sunken">
              <Image src={icon} alt="" width={36} height={36} />
            </div>
            <h3 className="mt-6 text-xl font-semibold text-foreground">{t(`items.${key}.name`)}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t(`items.${key}.ageRange`)}</p>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              {t(`items.${key}.description`)}
            </p>
          </article>
        ))}
      </div>
    </Section>
  );
}
