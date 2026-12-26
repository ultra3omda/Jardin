import { ClipboardList, MessagesSquare, ReceiptText, School } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Illustration } from '@/components/ui/illustration';

const POINTS = [
  ['marks', ClipboardList],
  ['families', MessagesSquare],
  ['money', ReceiptText],
  ['schools', School],
] as const;

/** Width of the picture of the gate, in pixels. */
const GATE_WIDTH = 384;

/**
 * What Klasso is, beside the forms on a wide screen: the night surface of the menu, and the full
 * picture of the gate in its frame (ADR 0019). The only coral of the page is in the picture.
 */
export function WelcomePanel() {
  const t = useTranslations('auth');
  const tCommon = useTranslations('common');

  return (
    <aside className="hidden flex-col justify-between gap-8 bg-night p-10 text-on-night lg:flex">
      <div>
        {/* Fraunces writes the title of a page, and the word « Klasso ». */}
        <p className="font-display text-2xl font-semibold rtl:font-display-ar rtl:text-3xl">
          {tCommon('appName')}
        </p>
        <p className="mt-1 text-sm text-on-night-muted">{tCommon('tagline')}</p>
      </div>

      <div className="max-w-md space-y-6">
        {/* The gate of a school, where the day starts. Left out on a screen too short for it. */}
        <Illustration
          name="entree-portail-haut"
          width={GATE_WIDTH}
          className="aspect-[4/3] rounded-2xl border border-night-active object-cover object-[center_88%] [@media(max-height:820px)]:hidden"
        />
        <p className="text-2xl font-semibold leading-8">{t('promise')}</p>
        <ul className="space-y-3 text-base leading-6">
          {POINTS.map(([point, Icon]) => (
            <li key={point} className="flex items-center gap-3">
              <Icon className="h-5 w-5 shrink-0 text-on-night-muted" aria-hidden="true" />
              {t(`points.${point}`)}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm text-on-night-muted">{t('madeFor')}</p>
    </aside>
  );
}
