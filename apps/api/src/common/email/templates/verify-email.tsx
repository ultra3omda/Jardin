import type { Locale } from '@ecole-saas/shared';

import { ActionMail, PLATFORM_NAME, type AccountMailProps } from './action-mail';
import { accountMailTexts } from './texts';

export interface VerifyEmailProps extends AccountMailProps {
  firstName: string;
  verifyUrl: string;
}

/** Sent to whoever opens an account, to check that the address is theirs. */
export function VerifyEmail({
  firstName,
  verifyUrl,
  tenantName = PLATFORM_NAME,
  ...reader
}: VerifyEmailProps) {
  return (
    <ActionMail
      {...reader}
      tenantName={tenantName}
      firstName={firstName}
      texts={accountMailTexts(reader.locale).verification(tenantName)}
      url={verifyUrl}
    />
  );
}

export const verifyEmailSubject = (
  locale: Locale | undefined,
  tenantName: string = PLATFORM_NAME,
): string => accountMailTexts(locale).verification(tenantName).subject;

export default VerifyEmail;
