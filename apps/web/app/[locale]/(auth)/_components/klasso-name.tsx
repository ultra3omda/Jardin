import { useTranslations } from 'next-intl';

import { SchoolMark } from '@/components/app-shell/school-mark';

/**
 * The mark and the name of Klasso at the top of the column, where no panel beside the form
 * shows them: a phone, a tablet.
 */
export function KlassoName() {
  const t = useTranslations('common');

  return (
    <p className="flex items-center gap-2 lg:hidden">
      <SchoolMark logoUrl={null} />
      {/* Fraunces writes the title of a page, and the word « Klasso ». */}
      <span className="font-display text-xl font-semibold text-foreground rtl:font-display-ar rtl:text-2xl">
        {t('appName')}
      </span>
    </p>
  );
}
