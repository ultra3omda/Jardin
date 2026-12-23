import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { pickAndUploadAttachment } from '@/lib/api/homework';

interface AttachmentFieldProps {
  /** Where the file was sent; empty when there is none. */
  address: string;
  onChange: (address: string) => void;
  /** While a file is on its way, the homework cannot be saved without it. */
  isSending: boolean;
  onSending: (isSending: boolean) => void;
}

/** A file that goes with the homework. */
export function AttachmentField({ address, onChange, isSending, onSending }: AttachmentFieldProps) {
  const [failure, setFailure] = useState<string | null>(null);

  async function attach() {
    setFailure(null);
    onSending(true);
    try {
      const sent = await pickAndUploadAttachment();
      if (sent) onChange(sent);
    } catch (error) {
      setFailure((error as Error).message);
    } finally {
      onSending(false);
    }
  }

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[700], marginBottom: 6 }}>
        Pièce jointe
      </Text>
      {address ? (
        <Attached onRemove={() => onChange('')} />
      ) : (
        <AttachButton isSending={isSending} onPress={() => void attach()} />
      )}
      {failure ? (
        <Text
          accessibilityRole="alert"
          style={{ fontSize: 13, color: colors.status.danger500, marginTop: 6 }}
        >
          {failure}
        </Text>
      ) : null}
    </View>
  );
}

function Attached({ onRemove }: { onRemove: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ flex: 1, fontSize: 13, color: colors.status.success500 }}>
        📎 Fichier joint
      </Text>
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel="Retirer la pièce jointe"
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Text style={{ color: colors.status.danger500, fontWeight: '600', fontSize: 13 }}>
          Retirer
        </Text>
      </Pressable>
    </View>
  );
}

function AttachButton({ isSending, onPress }: { isSending: boolean; onPress: () => void }) {
  const isPhoneApp = Platform.OS !== 'web';
  const label = isPhoneApp ? 'Disponible sur le web' : '+ Joindre un fichier (PDF, image)';
  return (
    <Pressable
      onPress={onPress}
      disabled={isSending || isPhoneApp}
      accessibilityRole="button"
      accessibilityLabel="Joindre un fichier"
      style={{
        minHeight: 44,
        justifyContent: 'center',
        borderRadius: radius.md,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.ink[300],
        alignItems: 'center',
        opacity: isPhoneApp ? 0.5 : 1,
      }}
    >
      <Text style={{ fontSize: 13, color: colors.ink[500], fontWeight: '600' }}>
        {isSending ? 'Envoi…' : label}
      </Text>
    </Pressable>
  );
}
