import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

import { Section } from './atoms/section';
import { MODULE_COUNT, MODULE_GROUPS } from './modules';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

/** Everything that a school can use, told as a table of contents: by group, in plain words. */
export function ModulesGrid() {
  const t = useTranslations('landing.modules');
  return (
    <Section id="features" alt>
      <h2 className={SECTION_TITLE}>{t('title')}</h2>
      <p className={cn(SECTION_INTRO, 'max-w-2xl')}>{t('subtitle', { count: MODULE_COUNT })}</p>
      <div className="mt-10 divide-y divide-hairline border-y border-hairline">
        {MODULE_GROUPS.map(({ name, modules }) => (
          <div key={name} className="grid gap-6 py-8 lg:grid-cols-[1fr_3fr] lg:gap-8">
            <h3 className="font-display text-2xl font-medium text-foreground rtl:font-display-ar rtl:text-3xl">
              {t(`groups.${name}`)}
            </h3>
            <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
              {modules.map((key) => (
                <li key={key}>
                  <h4 className="font-semibold text-foreground">{t(`items.${key}.name`)}</h4>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {t(`items.${key}.description`)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}
