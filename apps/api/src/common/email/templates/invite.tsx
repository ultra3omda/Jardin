import type { Locale } from '@ecole-saas/shared';

import { ActionMail, type AccountMailProps } from './action-mail';
import { accountMailTexts } from './texts';

export interface InviteEmailProps extends AccountMailProps {
  /** Display name of the super_admin who minted the invite */
  inviterName: string;
  /** Absolute URL pointing at /register?token=… */
  registerUrl: string;
  /** Number of days until the invite expires (passed for display) */
  expiresInDays: number;
}

/** Sent to the future director of a school: whoever receives it has no account yet. */
export function InviteEmail({
  inviterName,
  registerUrl,
  expiresInDays,
  ...reader
}: InviteEmailProps) {
  const { locale, tenantName } = reader;
  return (
    <ActionMail
      {...reader}
      texts={accountMailTexts(locale).invitation(inviterName, tenantName, expiresInDays)}
      url={registerUrl}
    />
  );
}

export const inviteSubject = (locale: Locale | undefined, tenantName?: string): string =>
  accountMailTexts(locale).invitation('', tenantName, 0).subject;

export default InviteEmail;
