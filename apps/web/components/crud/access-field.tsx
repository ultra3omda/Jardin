'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';

interface Props {
  hasAccess: boolean;
  onChange: (hasAccess: boolean) => void;
}

/** Whether a new employee opens Klasso: a cleaner or a guard may only be on the payroll. */
export function AccessField({ hasAccess, onChange }: Props) {
  const t = useTranslations('accounts');
  const hintId = useId();
  return (
    <div className="space-y-1">
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          className="h-5 w-5 rounded-sm accent-primary"
          checked={hasAccess}
          aria-describedby={hasAccess ? undefined : hintId}
          onChange={({ target }) => onChange(target.checked)}
        />
        {t('giveAccess')}
      </label>
      {!hasAccess && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {t('withoutAccess')}
        </p>
      )}
    </div>
  );
}
