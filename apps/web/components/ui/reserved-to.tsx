'use client';

import { useTranslations } from 'next-intl';

/** What somebody reads instead of a page that their role does not open. */
export function ReservedTo({ people }: { people: 'staff' | 'staffAndParents' }) {
  const t = useTranslations('common');
  return (
    <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
      {t(`reservedTo.${people}`)}
    </p>
  );
}
