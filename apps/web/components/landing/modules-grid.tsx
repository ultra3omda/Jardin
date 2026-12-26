import { useTranslations } from 'next-intl';

import { Eyebrow } from './atoms/eyebrow';
import { Section } from './atoms/section';
import { MODULES } from './modules';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

/** What a school can use: a plain list on the paper, each module with its icon and its word. */
export function ModulesGrid() {
  const t = useTranslations('landing.modules');
  return (
    <Section id="features">
      <div className="mx-auto max-w-2xl text-center">
        <Eyebrow className="mb-4 justify-center">{t('eyebrow')}</Eyebrow>
        <h2 className={SECTION_TITLE}>{t('title')}</h2>
        <p className={SECTION_INTRO}>{t('subtitle', { count: MODULES.length })}</p>
      </div>
      <div className="mt-14 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map(({ key, icon: Icon }) => (
          <div key={key} className="flex gap-4">
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-md bg-sunken text-foreground">
              <Icon className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-foreground">{t(`items.${key}.name`)}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t(`items.${key}.description`)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
