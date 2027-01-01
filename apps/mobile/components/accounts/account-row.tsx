import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { RADIUS_PX, whose } from '@ecole-saas/shared';
import { ConfirmDialog, StatusChip, Tap, Text, haptic, semantic } from '@klasso/ui-mobile';
import { Initials } from '@/components/lists/initials';
import { Refusal } from '@/components/ui/refusal';
import { setAccountActive } from '@/lib/api/accounts';
import { HR_KEY } from '@/lib/api/hr';
import { DIRECTORY_KEY, type DirectoryKind, type StaffUser } from '@/lib/api/staff';
import { emailText } from '@/lib/email-text';

const ROW_HEIGHT = 64;

const ROW: ViewStyle = {
  minHeight: ROW_HEIGHT,
  justifyContent: 'center',
  paddingStart: 12,
  paddingEnd: 4,
  paddingVertical: 8,
  borderWidth: 1,
  borderColor: semantic.hairline,
  borderRadius: RADIUS_PX.container,
  backgroundColor: semantic.card,
};

/** Somebody who has, or had, access to the school. */
export function AccountRow({ kind, account }: { kind: DirectoryKind; account: StaffUser }) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  const change = useAccountChange(kind, account.id);
  const name = `${account.firstName} ${account.lastName}`;
  const isClosed = account.deletedAt !== null;

  function ask() {
    // The hand is warned before the question that closes an account (MASTER.md § 8).
    haptic('warning');
    setIsAsking(true);
  }

  return (
    <View style={ROW}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Initials firstName={account.firstName} lastName={account.lastName} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text>{name}</Text>
          <Text variant="hint" tone="muted">
            {emailText(account.email, t)}
          </Text>
          {isClosed || !account.hasAccess ? (
            <StatusChip
              role="neutral"
              label={t(isClosed ? 'accounts.closed' : 'accounts.noAccess')}
              style={{ marginTop: 4 }}
            />
          ) : null}
        </View>
        <RowButton
          label={isClosed ? t('accounts.reopen') : t('accounts.close')}
          name={name}
          isRemoving={!isClosed}
          disabled={change.isPending}
          onPress={() => (isClosed ? change.mutate(true) : ask())}
        />
      </View>
      <Refusal error={change.error} />
      <ConfirmDialog
        visible={isAsking}
        title={t('accounts.closeQuestion', whose(name))}
        message={t(account.hasAccess ? `accounts.closeText.${kind}` : 'accounts.closeNoAccess')}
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
        // The timetables and the file of a child say whose account is closed, the staff file
        // whose contracts stopped.
        [DIRECTORY_KEY(kind), ['classes'], ['parent-relations'], HR_KEY].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

interface RowButtonProps {
  label: string;
  /** Whose account it is: the same button is on every row. */
  name: string;
  /** It takes something away: written in the colour of what needs care. */
  isRemoving: boolean;
  disabled: boolean;
  onPress: () => void;
}

function RowButton({ label, name, isRemoving, disabled, onPress }: RowButtonProps) {
  const { t } = useTranslation();
  const tone = disabled ? 'disabled' : isRemoving ? 'negative' : 'action';
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={t('common.actionOn', { action: label, what: name })}
      style={{ justifyContent: 'center', paddingHorizontal: 8, borderRadius: RADIUS_PX.control }}
    >
      <Text variant="hintStrong" tone={tone}>
        {label}
      </Text>
    </Tap>
  );
}
