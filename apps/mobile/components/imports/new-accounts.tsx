import { BYTE_ORDER_MARK, toCsv } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';

import { Button, Card, Text } from '@klasso/ui-mobile';
import type { NewAccount } from '@/lib/api/imports';
import { saveFile } from '@/lib/save-file';

interface PasswordsCardProps {
  accounts: NewAccount[];
  /** The list the people come from, as the person reads it. */
  listName: string;
}

/** The server gives these passwords once: leaving the page loses them. */
export function PasswordsCard({ accounts, listName }: PasswordsCardProps) {
  const { t } = useTranslation();
  const save = () => {
    const lines = toCsv(accounts, [
      { header: t('fields.firstName'), value: ({ firstName }) => firstName },
      { header: t('fields.lastName'), value: ({ lastName }) => lastName },
      { header: t('fields.email'), value: ({ email }) => email },
      { header: t('accounts.password'), value: ({ tempPassword }) => tempPassword },
    ]);
    saveFile(
      new Blob([BYTE_ORDER_MARK, lines], { type: 'text/csv;charset=utf-8;' }),
      `${t('imports.passwords.file', { list: listName })}.csv`,
    );
  };
  return (
    <Card>
      <Text variant="section" accessibilityRole="header">
        {t('imports.passwords.title')}
      </Text>
      <Text variant="hint" tone="muted" style={{ marginTop: 8, marginBottom: 16 }}>
        {t('imports.passwords.how')}
      </Text>
      <Button label={t('imports.passwords.save')} variant="secondary" onPress={save} />
    </Card>
  );
}

export function AccountRow({ account }: { account: NewAccount }) {
  const { firstName, lastName, email, tempPassword } = account;
  return (
    <Card style={{ gap: 4 }}>
      <Text variant="hintStrong">
        {firstName} {lastName}
      </Text>
      <Text variant="hint" tone="muted">
        {email}
      </Text>
      {/* A password is read from the left, whatever the language of the page. */}
      <Text selectable variant="cardTitle" style={{ writingDirection: 'ltr' }}>
        {tempPassword}
      </Text>
    </Card>
  );
}
