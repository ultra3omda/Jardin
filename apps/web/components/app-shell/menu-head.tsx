'use client';

import { brandOf } from '@ecole-saas/shared';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { SchoolMark } from './school-mark';

/** Drawn inside the element, so that the edge of the menu does not cut it. */
const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

interface Props {
  /** The first page of the person, which the head leads to. */
  home: string;
  /** Given to the menu of a phone, which has a button to close it. */
  onClose?: () => void;
}

/** The school at the top of the menu, which leads to the first page. */
export function MenuHead({ home, onClose }: Props) {
  const t = useTranslations('shell');
  const tCommon = useTranslations('common');
  const tenant = useAuthStore((s) => s.tenant);

  return (
    <div className="flex h-[4.5rem] shrink-0 items-center justify-between">
      <Link
        href={home}
        onClick={onClose}
        className={`flex h-full min-w-0 flex-1 items-center gap-3 rounded-2xl px-5 ${FOCUS}`}
      >
        <SchoolMark logoUrl={brandOf(tenant?.brand).logoUrl} />
        <span className="flex min-w-0 flex-col">
          {/* Fraunces writes the title of a page, and the word « Klasso ». */}
          <span className="font-display text-lg font-semibold leading-6 rtl:font-display-ar rtl:text-xl">
            {tCommon('appName')}
          </span>{' '}
          {tenant && (
            <span className="truncate text-sm leading-5 text-muted-foreground">{tenant.name}</span>
          )}
        </span>
      </Link>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={`me-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-accent ${FOCUS}`}
          aria-label={t('closeMenu')}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
