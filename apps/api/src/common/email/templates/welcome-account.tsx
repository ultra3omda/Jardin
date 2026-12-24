import type { Locale } from '@ecole-saas/shared';
import { Text } from '@react-email/components';

import { ActionMail, MailAddress, type AccountMailProps } from './action-mail';
import { bodyTextStyle } from './layout';
import { accountMailTexts } from './texts';

export interface WelcomeAccountEmailProps extends Omit<AccountMailProps, 'tenantName'> {
  firstName: string;
  schoolName: string;
  /** Single-use link through which the person chooses a password. */
  passwordUrl: string;
  /** Where they sign in from then on. */
  loginUrl: string;
  /** Number of days until the link expires. */
  expiresInDays: number;
}

/** Sent to a teacher, staff member or parent when the school opens their account. */
export function WelcomeAccountEmail({
  firstName,
  schoolName,
  passwordUrl,
  loginUrl,
  expiresInDays,
  ...reader
}: WelcomeAccountEmailProps) {
  const texts = accountMailTexts(reader.locale).welcome(schoolName, expiresInDays);
  return (
    <ActionMail
      {...reader}
      tenantName={schoolName}
      firstName={firstName}
      texts={texts}
      url={passwordUrl}
    >
      <Text style={bodyTextStyle}>{texts.signIn}</Text>
      <MailAddress url={loginUrl} />
      <Text style={bodyTextStyle}>{texts.help}</Text>
    </ActionMail>
  );
}

export const welcomeAccountSubject = (locale: Locale | undefined, schoolName: string): string =>
  accountMailTexts(locale).welcome(schoolName, 0).subject;

export default WelcomeAccountEmail;
