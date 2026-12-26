import { useTranslations } from 'next-intl';
import { Clock, Leaf, Smartphone, Shield, MessageSquare, Upload } from 'lucide-react';

import { SUPPORT_EMAIL } from '@/lib/config/contact';

import { Eyebrow } from './atoms/eyebrow';

const ITEMS = [
  { key: 'time', icon: Clock },
  { key: 'paperless', icon: Leaf },
  { key: 'mobileParents', icon: Smartphone },
  { key: 'dataControl', icon: Shield },
  { key: 'support', icon: MessageSquare },
  { key: 'migration', icon: Upload },
] as const;

/**
 * Benefits — the dark band in the middle of the page, on the same night surface as the menu
 * of the application. Each reason lies one step lighter on it.
 */
export function Benefits() {
  const t = useTranslations('landing.benefits');
  return (
    <section className="relative isolate overflow-hidden bg-night py-20 text-on-night sm:py-28">
      <div className="container relative z-10 mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl">
          <Eyebrow className="mb-4 text-on-night-muted">{t('eyebrow')}</Eyebrow>
          <h2 className="font-display text-3xl font-medium tracking-tight sm:text-4xl rtl:font-display-ar rtl:text-4xl rtl:font-semibold rtl:leading-snug sm:rtl:text-5xl sm:rtl:leading-snug">
            {t('title')}
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-on-night-muted">{t('intro')}</p>
        </div>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ITEMS.map(({ key, icon: Icon }) => (
            <div key={key} className="rounded-lg bg-night-active p-6 sm:p-7">
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-night">
                <Icon className="h-5 w-5" aria-hidden />
              </div>
              <h3 className="mt-5 text-lg font-semibold">{t(`items.${key}.title`)}</h3>
              <p className="mt-2 leading-relaxed text-on-night-muted">
                {t(`items.${key}.description`, { email: SUPPORT_EMAIL })}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
