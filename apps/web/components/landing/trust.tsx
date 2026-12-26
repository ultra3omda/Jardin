import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

import { SECTION_TITLE } from './section-heading';

const ITEMS = ['isolation', 'access', 'hosting', 'backups'] as const;

/**
 * Where the data of a school is, and who sees it. The one dark band of the page, on the night
 * surface of the menu of the application: the question on which a school decides.
 */
export function Trust() {
  const t = useTranslations('landing.trust');
  return (
    <section className="bg-night py-16 text-on-night sm:py-24">
      <div className="container mx-auto grid gap-10 px-4 sm:px-6 lg:grid-cols-[2fr_3fr] lg:gap-16 lg:px-8">
        <h2 className={cn(SECTION_TITLE, 'text-balance text-on-night')}>{t('title')}</h2>
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {ITEMS.map((key) => (
            <div key={key}>
              <dt className="text-lg font-semibold">{t(`items.${key}.title`)}</dt>
              <dd className="mt-2 leading-relaxed text-on-night-muted">
                {t(`items.${key}.description`)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
