import { useTranslations } from 'next-intl';

import { SUPPORT_EMAIL } from '@/lib/config/contact';

import { Section } from './atoms/section';

export const QUESTIONS = [
  'price',
  'excel',
  'parents',
  'hosting',
  'children',
  'commitment',
  'languages',
  'start',
] as const;

export function Faq() {
  const t = useTranslations('landing.faq');

  return (
    <Section id="faq">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <h2 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
            {t('title')}
          </h2>
          <p className="mt-4 text-lg text-ink-muted">{t('subtitle')}</p>
        </div>
        <div className="mt-12 divide-y divide-paper-edge border-y border-paper-edge">
          {QUESTIONS.map((key) => (
            <details key={key} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-medium text-ink">
                <span>{t(`items.${key}.q`)}</span>
                <span
                  aria-hidden
                  className="flex h-7 w-7 flex-none items-center justify-center rounded-full border border-paper-edge text-ink-muted transition group-open:rotate-45 group-open:border-terracotta group-open:text-terracotta"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 leading-relaxed text-ink-muted">
                {t(`items.${key}.a`, { email: SUPPORT_EMAIL })}
              </p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}
