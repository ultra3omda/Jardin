import type { Locale } from '@ecole-saas/shared';
import { Text } from '@react-email/components';

import { ActionMail, PLATFORM_NAME, type AccountMailProps } from './action-mail';
import { bodyTextStyle } from './layout';
import { accountMailTexts } from './texts';

export interface ResetPasswordEmailProps extends AccountMailProps {
  firstName: string;
  resetUrl: string;
}

/** Sent to whoever says they forgot their password. */
export function ResetPasswordEmail({
  firstName,
  resetUrl,
  tenantName = PLATFORM_NAME,
  ...reader
}: ResetPasswordEmailProps) {
  const texts = accountMailTexts(reader.locale).passwordReset(tenantName);
  return (
    <ActionMail
      {...reader}
      tenantName={tenantName}
      firstName={firstName}
      texts={texts}
      url={resetUrl}
    >
      <Text style={bodyTextStyle}>{texts.notYou}</Text>
    </ActionMail>
  );
}

export const resetPasswordSubject = (
  locale: Locale | undefined,
  tenantName: string = PLATFORM_NAME,
): string => accountMailTexts(locale).passwordReset(tenantName).subject;

export default ResetPasswordEmail;
