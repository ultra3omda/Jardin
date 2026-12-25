import { BYTE_ORDER_MARK, toCsv } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, Card, colors, fonts, radius } from '@klasso/ui-mobile';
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
      <Text
        accessibilityRole="header"
        style={{ fontSize: 18, fontFamily: fonts.display, color: colors.ink[900] }}
      >
        {t('imports.passwords.title')}
      </Text>
      <Text
        style={{
          fontSize: 13,
          lineHeight: 19,
          fontFamily: fonts.body,
          color: colors.ink[500],
          marginTop: 6,
          marginBottom: 14,
        }}
      >
        {t('imports.passwords.how')}
      </Text>
      <Button label={t('imports.passwords.save')} variant="secondary" onPress={save} />
    </Card>
  );
}

export function AccountRow({ account }: { account: NewAccount }) {
  const { firstName, lastName, email, tempPassword } = account;
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 12,
      }}
    >
      <Text style={{ fontSize: 14, fontFamily: fonts.bodySemibold, color: colors.ink[900] }}>
        {firstName} {lastName}
      </Text>
      <Text style={{ fontSize: 13, fontFamily: fonts.body, color: colors.ink[500], marginTop: 2 }}>
        {email}
      </Text>
      <Text
        selectable
        style={{
          fontSize: 15,
          fontFamily: fonts.bodySemibold,
          color: colors.ink[900],
          marginTop: 4,
          writingDirection: 'ltr',
        }}
      >
        {tempPassword}
      </Text>
    </View>
  );
}
