import { useTranslations } from 'next-intl';

import { Illustration } from '@/components/ui/illustration';

import { Eyebrow } from './atoms/eyebrow';
import { Section } from './atoms/section';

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
        <h2 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          {t('title')}
        </h2>
        <p className="mt-4 text-lg text-ink-muted">{t('subtitle')}</p>
      </div>
      <div className="mt-14 grid gap-8 md:grid-cols-2">
        {SCENES.map(({ key, picture }) => (
          <article
            key={key}
            className="overflow-hidden rounded-3xl border border-paper-edge bg-paper shadow-sm"
          >
            <Illustration
              name={picture}
              width={PICTURE_WIDTH}
              sizes={PICTURE_SIZES}
              alt={t(`items.${key}.alt`)}
              className="w-full"
            />
            <div className="p-6 sm:p-8">
              <h3 className="font-display text-xl font-semibold text-ink">
                {t(`items.${key}.name`)}
              </h3>
              <p className="mt-3 leading-relaxed text-ink-muted">{t(`items.${key}.text`)}</p>
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
