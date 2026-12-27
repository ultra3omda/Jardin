'use client';

import { brandOf } from '@ecole-saas/shared';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { cn } from '@/lib/utils';

import { FOCUS_ON_NIGHT } from './on-night';
import { SchoolMark } from './school-mark';

interface Props {
  /** The first page of the person, which the head leads to. */
  home: string;
  /** Beside the domains alone, there is room for the mark only: the names are heard. */
  isNarrow?: boolean;
  /** Given to the menu of a phone, which has a button to close it. */
  onClose?: () => void;
}

/** The school at the top of the menu, which leads to the first page. */
export function MenuHead({ home, isNarrow = false, onClose }: Props) {
  const t = useTranslations('shell');
  const tCommon = useTranslations('common');
  const tenant = useAuthStore((s) => s.tenant);

  return (
    <div className="flex h-[4.5rem] shrink-0 items-center justify-between border-b border-night-active">
      <Link
        href={home}
        onClick={onClose}
        title={isNarrow ? tenant?.name : undefined}
        className={cn(
          'flex h-full min-w-0 flex-1 items-center gap-3',
          isNarrow ? 'justify-center' : 'px-5',
          FOCUS_ON_NIGHT,
        )}
      >
        <SchoolMark logoUrl={brandOf(tenant?.brand).logoUrl} />
        <span className={cn('flex min-w-0 flex-col', isNarrow && 'sr-only')}>
          {/* Fraunces writes the title of a page, and the word « Klasso ». */}
          <span className="font-display text-lg font-semibold leading-6 rtl:font-display-ar rtl:text-xl">
            {tCommon('appName')}
          </span>{' '}
          {tenant && (
            <span className="truncate text-sm leading-5 text-on-night-muted">{tenant.name}</span>
          )}
        </span>
      </Link>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={cn(
            'me-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-night-active',
            FOCUS_ON_NIGHT,
          )}
          aria-label={t('closeMenu')}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
