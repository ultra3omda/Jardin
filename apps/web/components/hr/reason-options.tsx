'use client';

import { useTranslations } from 'next-intl';

import { namesOf } from './labels';

/** The reasons of a list of choices, after a line that is none of them. */
export function ReasonOptions<Code extends string>({
  reasons,
}: {
  reasons: Parameters<typeof namesOf<Code>>[0];
}) {
  const t = useTranslations('hr');
  return (
    <>
      <option value="">{t('contracts.chooseReason')}</option>
      {Object.entries<string>(namesOf(reasons, t)).map(([code, name]) => (
        <option key={code} value={code}>
          {name}
        </option>
      ))}
    </>
  );
}
