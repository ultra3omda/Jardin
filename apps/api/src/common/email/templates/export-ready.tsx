import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  formatDateTimeIn,
  type Locale,
} from '@ecole-saas/shared';
import { Text } from '@react-email/components';

import { ActionMail, PLATFORM_NAME, type AccountMailProps } from './action-mail';
import { bodyTextStyle } from './layout';
import { accountMailTexts } from './texts';

const DAY_AND_TIME = {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
} as const;

export interface ExportReadyEmailProps extends AccountMailProps {
  firstName: string;
  /** Pre-signed Cloudflare R2 URL to download the export archive */
  downloadUrl: string;
  /** ISO 8601 timestamp at which the signed URL expires */
  expiresAtIso: string;
}

/** Sent to whoever asked for a copy of the data kept about them. */
export function ExportReadyEmail({
  firstName,
  downloadUrl,
  expiresAtIso,
  tenantName = PLATFORM_NAME,
  ...reader
}: ExportReadyEmailProps) {
  const { locale = DEFAULT_LOCALE } = reader;
  const until = formatDateTimeIn(DEFAULT_TIME_ZONE, new Date(expiresAtIso), locale, DAY_AND_TIME);
  const texts = accountMailTexts(locale).dataExport(tenantName, until);
  return (
    <ActionMail
      {...reader}
      tenantName={tenantName}
      firstName={firstName}
      texts={texts}
      url={downloadUrl}
    >
      <Text style={bodyTextStyle}>{texts.content}</Text>
    </ActionMail>
  );
}

export const exportReadySubject = (
  locale: Locale | undefined,
  tenantName: string = PLATFORM_NAME,
): string => accountMailTexts(locale).dataExport(tenantName, '').subject;

export default ExportReadyEmail;
