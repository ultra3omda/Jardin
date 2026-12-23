import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ConfirmDialog, colors, radius } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { setAccountActive } from '@/lib/api/accounts';
import { DIRECTORY_KEY, type DirectoryKind, type StaffUser } from '@/lib/api/staff';

/** What closing an account changes for the school. */
const CONSEQUENCE: Record<DirectoryKind, string> = {
  teachers:
    "Cette personne ne pourra plus se connecter. Ses cours restent dans l'emploi du temps : pensez à les confier à quelqu'un d'autre. Vous pourrez réactiver le compte.",
  parents:
    'Cette personne ne pourra plus se connecter ni suivre ses enfants. Les liens avec eux sont gardés, et vous pourrez réactiver le compte.',
  staff: 'Cette personne ne pourra plus se connecter. Vous pourrez réactiver le compte.',
};

/** Somebody who has, or had, access to the school. */
export function AccountRow({ kind, account }: { kind: DirectoryKind; account: StaffUser }) {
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
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>{name}</Text>
          <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
            {account.email}
          </Text>
          {isClosed ? <ClosedAccountBadge /> : null}
        </View>
        <RowButton
          label={isClosed ? 'Réactiver' : 'Désactiver'}
          name={name}
          color={isClosed ? colors.ink[900] : colors.status.danger500}
          disabled={change.isPending}
          onPress={() => (isClosed ? change.mutate(true) : setIsAsking(true))}
        />
      </View>
      <Refusal error={change.error} />
      <ConfirmDialog
        visible={isAsking}
        title={`Désactiver le compte de ${name} ?`}
        message={CONSEQUENCE[kind]}
        confirmLabel="Désactiver"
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
        // The timetables say whose account is closed.
        [DIRECTORY_KEY(kind), ['classes']].map((queryKey) => qc.invalidateQueries({ queryKey })),
      ),
  });
}

function ClosedAccountBadge() {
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
      Compte désactivé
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
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${name}`}
      hitSlop={8}
      style={{ paddingLeft: 12 }}
    >
      <Text style={{ color, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}
