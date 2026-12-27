import { DatabaseBackup, KeyRound, School, Server } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';

import { SECTION_TITLE } from './section-heading';

const ITEMS = [
  { key: 'isolation', icon: School },
  { key: 'access', icon: KeyRound },
  { key: 'hosting', icon: Server },
  { key: 'backups', icon: DatabaseBackup },
] as const;

/**
 * Where the data of a school is, and who sees it. The one dark band of the page, on the night
 * surface of the menu of the application: the question on which a school decides.
 */
export function Trust() {
  const t = useTranslations('landing.trust');
  return (
    <section className="bg-night py-16 text-on-night sm:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className={cn(SECTION_TITLE, 'max-w-3xl text-balance text-on-night')}>{t('title')}</h2>
        <dl className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
          {ITEMS.map(({ key, icon: Icon }) => (
            <div key={key} className="relative ps-16">
              <dt className="text-lg font-semibold">
                <span className="absolute start-0 top-0 flex h-11 w-11 items-center justify-center rounded-lg bg-on-night/10">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                {t(`items.${key}.title`)}
              </dt>
              <dd className="mt-1.5 leading-relaxed text-on-night-muted">
                {t(`items.${key}.description`)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
