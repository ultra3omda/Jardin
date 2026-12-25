import { Button, Section, Text } from '@react-email/components';
import type { Locale, TenantBrand } from '@ecole-saas/shared';

import { EmailLayout, bodyTextStyle, ctaButtonStyle, fallbackUrlStyle } from './layout';

/** Every text comes ready to read: the template speaks no language of its own. */
export interface NotificationEmailProps {
  locale: Locale;
  schoolName: string;
  brand: TenantBrand;
  /** Shown next to the subject in the list of mails: nothing private there. */
  preview: string;
  title: string;
  greeting: string;
  body: string;
  /** The button that opens what the mail is about. */
  action?: { label: string; url: string; copyLink: string };
  footer: string;
}

/** What happened at school, in the colours of the school. */
export function NotificationEmail({
  locale,
  schoolName,
  brand,
  preview,
  title,
  greeting,
  body,
  action,
  footer,
}: NotificationEmailProps) {
  return (
    <EmailLayout
      preview={preview}
      brand={brand}
      tenantName={schoolName}
      locale={locale}
      footer={footer}
    >
      <Text style={titleStyle}>{title}</Text>
      <Text style={bodyTextStyle}>{greeting}</Text>
      <Text style={bodyTextStyle}>{body}</Text>
      {action ? (
        <>
          <Section style={{ margin: '24px 0' }}>
            <Button href={action.url} style={ctaButtonStyle(brand)}>
              {action.label}
            </Button>
          </Section>
          <Text style={bodyTextStyle}>{action.copyLink}</Text>
          <Text dir="ltr" style={fallbackUrlStyle}>
            {action.url}
          </Text>
        </>
      ) : null}
    </EmailLayout>
  );
}

const titleStyle = {
  fontSize: '20px',
  fontWeight: 700,
  lineHeight: '28px',
  color: '#0f172a',
  margin: '0 0 16px',
};

export default NotificationEmail;
