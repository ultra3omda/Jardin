import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { CardAction } from '@/components/ui/card-actions';

interface RegisterCardProps {
  title: string;
  /** Beside the title. */
  chip?: ReactNode;
  /** When it was, where… */
  details: string;
  text?: string | null;
  /** What tells this entry from the others, for a screen reader: "Vol, 15/10/2026 14:00". */
  about: string;
  /** For an entry that waits for an answer. */
  onResolve?: () => void;
  onRemove: () => void;
}

/** An entry of a safety register: an incident, a visit or a drill. */
export function RegisterCard({
  title,
  chip,
  details,
  text,
  about,
  onResolve,
  onRemove,
}: RegisterCardProps) {
  const { t } = useTranslation();
  const resolve = t('security.markResolved');
  const remove = t('common.delete');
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
          {title}
        </Text>
        {chip}
      </View>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 4 }}>{details}</Text>
      {text ? (
        <Text style={{ fontSize: 13, color: colors.ink[700], marginTop: 6 }}>{text}</Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
        {onResolve ? (
          <CardAction
            label={resolve}
            name={t('common.labelled', { label: resolve, value: about })}
            color={colors.success}
            onPress={onResolve}
          />
        ) : null}
        <CardAction
          label={remove}
          name={t('common.labelled', { label: remove, value: about })}
          color={colors.danger}
          onPress={onRemove}
        />
      </View>
    </View>
  );
}
