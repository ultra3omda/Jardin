import { DEFAULT_BRAND, DEFAULT_LOCALE, type Locale, type TenantBrand } from '@ecole-saas/shared';
import { Button, Section, Text } from '@react-email/components';
import type { ReactNode } from 'react';

import { EmailLayout, bodyTextStyle, ctaButtonStyle, fallbackUrlStyle } from './layout';
import { accountMailTexts } from './texts';
import type { MailTexts } from './texts/account-mail-texts';

/** Writes in its own name to whoever has no school yet. */
export const PLATFORM_NAME = 'Klasso';

/** What the senders of every mail about an account may say of its reader. */
export interface AccountMailProps {
  /** Language of the reader; French when it is not known. */
  locale?: Locale;
  brand?: TenantBrand;
  /** Name of their school. */
  tenantName?: string;
}

interface ActionMailProps extends AccountMailProps {
  firstName?: string;
  texts: Pick<MailTexts, 'preview' | 'intro' | 'button'>;
  url: string;
  /** What is left to say between the button and its address. */
  children?: ReactNode;
}

/** A few words, a button, then its address for those whose button does not work. */
export function ActionMail({
  locale = DEFAULT_LOCALE,
  brand = DEFAULT_BRAND,
  tenantName = PLATFORM_NAME,
  firstName,
  texts,
  url,
  children,
}: ActionMailProps) {
  const { greeting, copyLink, footer } = accountMailTexts(locale);
  return (
    <EmailLayout
      preview={texts.preview}
      brand={brand}
      tenantName={tenantName}
      locale={locale}
      footer={footer(tenantName)}
    >
      <Text style={bodyTextStyle}>{greeting(firstName)}</Text>
      <Text style={bodyTextStyle}>{texts.intro}</Text>
      <Section style={{ margin: '24px 0' }}>
        <Button href={url} style={ctaButtonStyle(brand)}>
          {texts.button}
        </Button>
      </Section>
      {children}
      <Text style={bodyTextStyle}>{copyLink}</Text>
      <MailAddress url={url} />
    </EmailLayout>
  );
}

/** An address is read from left to right, in an Arabic mail as well. */
export function MailAddress({ url }: { url: string }) {
  return (
    <Text dir="ltr" style={fallbackUrlStyle}>
      {url}
    </Text>
  );
}
