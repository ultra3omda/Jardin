import { useTranslations } from 'next-intl';

import { Eyebrow } from './atoms/eyebrow';
import { Section } from './atoms/section';
import { MODULES } from './modules';

export function ModulesGrid() {
  const t = useTranslations('landing.modules');
  return (
    <Section id="features">
      <div className="mx-auto max-w-2xl text-center">
        <Eyebrow className="mb-4 justify-center">{t('eyebrow')}</Eyebrow>
        <h2 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          {t('title')}
        </h2>
        <p className="mt-4 text-lg text-ink-muted">{t('subtitle', { count: MODULES.length })}</p>
      </div>
      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map(({ key, icon: Icon }) => (
          <div
            key={key}
            className="group rounded-2xl border border-paper-edge bg-paper p-6 transition hover:border-terracotta hover:shadow-md"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-terracotta/10 text-terracotta transition group-hover:rotate-[5deg]">
              <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            </div>
            <h3 className="mt-5 font-display text-lg font-semibold text-ink">
              {t(`items.${key}.name`)}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {t(`items.${key}.description`)}
            </p>
          </div>
        ))}
      </div>
    </Section>
  );
}
