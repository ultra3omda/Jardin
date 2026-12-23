import { Text, View } from 'react-native';

import { Button, FormSheet, colors, radius } from '@klasso/ui-mobile';
import type { StaffMutationResult } from '@/lib/api/staff';

interface FirstPasswordSheetProps {
  account: StaffMutationResult;
  onClose: () => void;
}

/** The password of an account that was just opened: it is shown this once. */
export function FirstPasswordSheet({ account, onClose }: FirstPasswordSheetProps) {
  const { firstName, lastName, email, tempPassword } = account;
  return (
    <FormSheet
      visible
      title="Compte créé"
      onClose={onClose}
      footer={<Button label="J'ai noté le mot de passe" onPress={onClose} />}
    >
      <Text style={{ fontSize: 14, color: colors.ink[700], marginBottom: 12 }}>
        {firstName} {lastName} ({email}) peut maintenant se connecter.
      </Text>
      {tempPassword ? (
        <View
          style={{
            backgroundColor: colors.ambre[50],
            borderWidth: 1,
            borderColor: colors.ambre[100],
            borderRadius: radius.md,
            padding: 14,
          }}
        >
          <Text style={{ fontSize: 12, color: colors.ink[500], marginBottom: 4 }}>
            Mot de passe temporaire
          </Text>
          <Text selectable style={{ fontSize: 18, fontWeight: '700', color: colors.ambre[700] }}>
            {tempPassword}
          </Text>
          <Text style={{ fontSize: 11, color: colors.ink[500], marginTop: 8 }}>
            Transmettez-le en sécurité ; il ne sera plus affiché.
          </Text>
        </View>
      ) : null}
    </FormSheet>
  );
}
