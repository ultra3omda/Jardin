import { useTranslations } from 'next-intl';

import { Illustration } from '@/components/ui/illustration';

import { Eyebrow } from './atoms/eyebrow';
import { Section } from './atoms/section';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

const SCENES = [
  { key: 'classroom', picture: 'scene-classe' },
  { key: 'office', picture: 'scene-direction' },
] as const;

/** Width, in pixels, of a picture on a wide screen: half of the page. */
const PICTURE_WIDTH = 640;
/** On a phone a picture is as wide as the screen; beyond, there are two side by side. */
const PICTURE_SIZES = '(min-width: 768px) 50vw, 100vw';

/** A day at school, in two pictures: what the teachers do with Klasso, and the direction. */
export function SchoolLife() {
  const t = useTranslations('landing.schoolLife');
  return (
    <Section id="school-life" alt>
      <div className="mx-auto max-w-2xl text-center">
        <Eyebrow className="mb-4 justify-center">{t('eyebrow')}</Eyebrow>
        <h2 className={SECTION_TITLE}>{t('title')}</h2>
        <p className={SECTION_INTRO}>{t('subtitle')}</p>
      </div>
      <div className="mt-14 grid gap-4 md:grid-cols-2">
        {SCENES.map(({ key, picture }) => (
          <article
            key={key}
            className="overflow-hidden rounded-lg border border-hairline bg-card"
          >
            <Illustration
              name={picture}
              width={PICTURE_WIDTH}
              sizes={PICTURE_SIZES}
              alt={t(`items.${key}.alt`)}
              className="w-full"
            />
            <div className="p-6 sm:p-8">
              <h3 className="text-xl font-semibold text-foreground">{t(`items.${key}.name`)}</h3>
              <p className="mt-3 leading-relaxed text-muted-foreground">
                {t(`items.${key}.text`)}
              </p>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
