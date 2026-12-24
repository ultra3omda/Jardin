'use client';

import { useTranslations } from 'next-intl';

import { GRADUATED } from '@/lib/api/class-promotion';
import type { SchoolClass } from '@/lib/api/classes';

export const SELECT = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

/** The `<option>`s for where pupils go: a class of the next year, or out of the school. */
export function TargetOptions({ targets }: { targets: readonly SchoolClass[] }) {
  const t = useTranslations('promotion');
  return (
    <>
      {targets.map(({ id, name, level }) => (
        <option key={id} value={id}>
          {name} ({level})
        </option>
      ))}
      <option value={GRADUATED}>{t('leaves')}</option>
    </>
  );
}
