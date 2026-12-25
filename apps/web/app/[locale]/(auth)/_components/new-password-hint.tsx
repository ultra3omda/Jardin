'use client';

import { useTranslations } from 'next-intl';

import { Link } from '@/i18n/routing';

import { useAuthPath } from './school-of-address';

/**
 * The way out for someone whose address is not confirmed and who has no valid
 * link any more: they cannot sign in to ask for another one, but the link to
 * choose a password reaches the same mailbox and confirms it too.
 */
export function NewPasswordHint() {
  const t = useTranslations('auth');
  const authPath = useAuthPath();

  return (
    <p>
      {t.rich('lostLink', {
        link: (chunks) => (
          <Link
            href={authPath('forgot-password')}
            className="font-medium underline underline-offset-4"
          >
            {chunks}
          </Link>
        ),
      })}
    </p>
  );
}
