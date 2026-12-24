import { useTranslations } from 'next-intl';

import { CopyLink } from '@/components/admin/copy-link';
import { ltr } from '@/components/admin/left-to-right';
import { SchoolSection } from '@/components/admin/school-section';
import { getAppUrl, getMobileWebUrl } from '@/lib/config/public-urls';

/** What the people of a school need to find it, on the site and in the application. */
export function SchoolAddresses({ slug }: { slug: string }) {
  const t = useTranslations('schools.addresses');
  return (
    <SchoolSection title={t('title')}>
      <CopyLink label={t('signIn')} url={`${getAppUrl()}/t/${slug}/login`} canOpen />
      <CopyLink
        label={t('app')}
        url={getMobileWebUrl()}
        note={t.rich('appCode', { code: slug, ltr })}
        canOpen
      />
    </SchoolSection>
  );
}
