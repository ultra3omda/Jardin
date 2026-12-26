'use client';

import { useTranslations } from 'next-intl';

import { WITHOUT_EMAIL, withoutEmail } from '@/components/accounts/without-email';
import { Notice } from '@/components/ui/notice';
import { Link } from '@/i18n/routing';
import { listParentAccounts } from '@/lib/api/parents';
import { useResource } from '@/lib/hooks/use-resource';

/** For the direction, who can give them an address: the parents who never read an announcement. */
export function ParentsNotReached(): JSX.Element | null {
  const t = useTranslations('announcements');
  const { data } = useResource(['parents', 'accounts'], listParentAccounts);
  const count = withoutEmail(data?.items ?? []).length;
  if (count === 0) return null;
  return (
    <Notice role="caution" announce={false}>
      {t('withoutEmail', { count })}{' '}
      <Link
        href={`/parents${WITHOUT_EMAIL}`}
        className="font-semibold underline underline-offset-4"
      >
        {t('seeWithoutEmail', { count })}
      </Link>
    </Notice>
  );
}
