import { useLocale, useTranslations } from 'next-intl';

import { languageTitle } from '@/components/admin/language-title';
import { PhoneLink } from '@/components/ui/phone-link';
import type { DemoRequestAdmin } from '@/lib/api/admin-demo';

/** Anybody fills in the public form: a `?` in an address must not add a copy or a subject. */
const mailTo = (address: string) => `mailto:${encodeURIComponent(address).replace('%40', '@')}`;

/** Whom to answer, how, and in which language. What the prospect did not give is not there. */
export function RequestContact({ request }: { request: DemoRequestAdmin }) {
  const t = useTranslations('platform.demo');
  const tCommon = useTranslations('common');
  const readerLocale = useLocale();
  const { firstName, lastName, email, phone, locale } = request;
  const name = [firstName, lastName].filter(Boolean).join(' ');
  return (
    <div className="space-y-1">
      {name && (
        <p className="font-medium text-foreground">
          <bdi>{name}</bdi>
        </p>
      )}
      {email && (
        <p>
          <a
            href={mailTo(email)}
            dir="ltr"
            className="break-all font-medium text-foreground underline underline-offset-4"
          >
            {email}
          </a>
        </p>
      )}
      {phone && (
        <p>
          <PhoneLink number={phone} />
        </p>
      )}
      {locale && (
        <p>
          {tCommon('labelled', {
            label: t('language'),
            value: languageTitle(locale, readerLocale),
          })}
        </p>
      )}
    </div>
  );
}
