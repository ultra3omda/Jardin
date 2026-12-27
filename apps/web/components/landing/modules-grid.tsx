import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

import { Section } from './atoms/section';
import { MODULE_COUNT, MODULE_GROUPS, MODULE_ICONS } from './modules';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

/** Everything that a school can use: four groups, each with its tint, in plain words. */
export function ModulesGrid() {
  const t = useTranslations('landing.modules');
  return (
    <Section id="features" alt>
      <h2 className={SECTION_TITLE}>{t('title')}</h2>
      <p className={cn(SECTION_INTRO, 'max-w-2xl')}>{t('subtitle', { count: MODULE_COUNT })}</p>
      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        {MODULE_GROUPS.map(({ name, modules, tint }) => (
          <div key={name} className={cn('rounded-2xl p-6 sm:p-8', tint.panel)}>
            <h3
              className={cn(
                'font-display text-2xl font-medium rtl:font-display-ar rtl:text-3xl',
                tint.ink,
              )}
            >
              {t(`groups.${name}`)}
            </h3>
            <ul className="mt-6 space-y-6">
              {modules.map((key) => {
                const Icon = MODULE_ICONS[key];
                return (
                  <li key={key} className="flex items-start gap-4">
                    <span
                      className={cn(
                        'flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-card',
                        tint.ink,
                      )}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-foreground">{t(`items.${key}.name`)}</h4>
                      <p className="mt-0.5 leading-relaxed text-foreground">
                        {t(`items.${key}.description`)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}
