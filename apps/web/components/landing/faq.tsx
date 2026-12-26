import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { SUPPORT_EMAIL } from '@/lib/config/contact';

import { Section } from './atoms/section';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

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
          <h2 className={SECTION_TITLE}>{t('title')}</h2>
          <p className={SECTION_INTRO}>{t('subtitle')}</p>
        </div>
        <div className="mt-12 divide-y divide-hairline border-y border-hairline">
          {QUESTIONS.map((key) => (
            <details key={key} className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-5 text-lg font-semibold text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                <span>{t(`items.${key}.q`)}</span>
                {/* The cross turns into « close » when the answer is open. */}
                <Plus
                  aria-hidden
                  className="h-5 w-5 flex-none text-muted-foreground duration-press ease-standard group-open:rotate-45 group-open:text-primary motion-safe:transition-transform"
                />
              </summary>
              <p className="pb-5 leading-relaxed text-muted-foreground">
                {t(`items.${key}.a`, { email: SUPPORT_EMAIL })}
              </p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}
