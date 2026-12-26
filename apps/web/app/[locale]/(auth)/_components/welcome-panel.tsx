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

/** What Klasso is, beside the forms on a wide screen. */
export function WelcomePanel() {
  const t = useTranslations('auth');
  const tCommon = useTranslations('common');

  return (
    <aside className="hidden flex-col justify-between bg-gradient-to-br from-navy-900 via-[#143966] to-navy-700 p-10 text-white md:flex">
      <div>
        <p className="font-serif text-2xl font-bold">{tCommon('appName')}</p>
        <p className="mt-1 text-sm text-white/80">{tCommon('tagline')}</p>
      </div>

      <div className="max-w-md space-y-6">
        {/* The gate of a school, where the day starts. Left out on a screen too short for it. */}
        <Illustration
          name="entree-portail-haut"
          width={GATE_WIDTH}
          className="aspect-[4/3] rounded-2xl object-cover object-[center_88%] shadow-xl shadow-black/30 ring-1 ring-white/15 [@media(max-height:820px)]:hidden"
        />
        <p className="font-serif text-[32px] font-medium leading-[1.15]">{t('promise')}</p>
        <ul className="space-y-3 text-sm text-white/90">
          {POINTS.map(([point, Icon]) => (
            <li key={point} className="flex items-center gap-3">
              <Icon className="h-5 w-5 shrink-0 text-ambre-500" aria-hidden="true" />
              {t(`points.${point}`)}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm text-white/80">{t('madeFor')}</p>
    </aside>
  );
}
