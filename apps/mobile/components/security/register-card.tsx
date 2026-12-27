import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Text } from '@klasso/ui-mobile';
import { CARD_ACTIONS_ROW, CardAction } from '@/components/ui/card-actions';
import { Written } from '@/components/ui/written';

interface RegisterCardProps {
  title: string;
  /** How grave it is and where it stands, under the title: the only colour of the card. */
  chips?: ReactNode;
  /** When it was, where… */
  details: string;
  text?: string | null;
  /** What tells this entry from the others, for a screen reader: "Vol, 15/10/2026 14:00". */
  about: string;
  /** For an entry that waits for an answer. */
  onResolve?: () => void;
  onRemove: () => void;
}

/** An entry of a safety register: an incident, a visit or a drill. Plain facts, in a neutral tone. */
export function RegisterCard({
  title,
  chips,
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
    <Card style={{ marginBottom: 12 }}>
      <Text variant="cardTitle">{title}</Text>
      <Text variant="hint" tone="muted">
        {details}
      </Text>
      {chips ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {chips}
        </View>
      ) : null}
      {text ? (
        <Written variant="hint" style={{ marginTop: 8 }}>
          {text}
        </Written>
      ) : null}
      <View style={CARD_ACTIONS_ROW}>
        {onResolve ? (
          <CardAction
            label={resolve}
            name={t('common.labelled', { label: resolve, value: about })}
            onPress={onResolve}
          />
        ) : null}
        <CardAction
          label={remove}
          name={t('common.labelled', { label: remove, value: about })}
          tone="negative"
          onPress={onRemove}
        />
      </View>
    </Card>
  );
}
