import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { ConfirmDialog, colors, radius } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { setAccountActive } from '@/lib/api/accounts';
import { HR_KEY } from '@/lib/api/hr';
import { DIRECTORY_KEY, type DirectoryKind, type StaffUser } from '@/lib/api/staff';
import { emailText } from '@/lib/email-text';

/** Somebody who has, or had, access to the school. */
export function AccountRow({ kind, account }: { kind: DirectoryKind; account: StaffUser }) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  const change = useAccountChange(kind, account.id);
  const name = `${account.firstName} ${account.lastName}`;
  const isClosed = account.deletedAt !== null;

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>{name}</Text>
          <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
            {emailText(account.email, t)}
          </Text>
          {isClosed ? <ClosedAccountBadge /> : null}
        </View>
        <RowButton
          label={isClosed ? t('accounts.reopen') : t('accounts.close')}
          name={name}
          color={isClosed ? colors.ink[900] : colors.danger}
          disabled={change.isPending}
          onPress={() => (isClosed ? change.mutate(true) : setIsAsking(true))}
        />
      </View>
      <Refusal error={change.error} />
      <ConfirmDialog
        visible={isAsking}
        title={t('accounts.closeQuestion', whose(name))}
        message={t(`accounts.closeText.${kind}`)}
        confirmLabel={t('accounts.close')}
        destructive
        loading={change.isPending}
        onConfirm={() => change.mutate(false, { onSettled: () => setIsAsking(false) })}
        onCancel={() => setIsAsking(false)}
      />
    </View>
  );
}

function useAccountChange(kind: DirectoryKind, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (isActive: boolean) => setAccountActive(kind, id, isActive),
    onSuccess: () =>
      Promise.all(
        // The timetables say whose account is closed, the staff file whose contracts stopped.
        [DIRECTORY_KEY(kind), ['classes'], HR_KEY].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

function ClosedAccountBadge() {
  const { t } = useTranslation();
  return (
    <Text
      style={{
        alignSelf: 'flex-start',
        marginTop: 6,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: radius.sm,
        overflow: 'hidden',
        fontSize: 11,
        fontWeight: '600',
        color: colors.ink[700],
        backgroundColor: colors.paper[100],
      }}
    >
      {t('accounts.closed')}
    </Text>
  );
}

interface RowButtonProps {
  label: string;
  /** Whose account it is: the same button is on every row. */
  name: string;
  color: string;
  disabled: boolean;
  onPress: () => void;
}

function RowButton({ label, name, color, disabled, onPress }: RowButtonProps) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={t('common.actionOn', { action: label, what: name })}
      hitSlop={8}
      style={{ paddingStart: 12 }}
    >
      <Text style={{ color, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
