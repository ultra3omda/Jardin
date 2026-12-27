import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Icon, StatusChip, Text } from '@klasso/ui-mobile';
import { CARD_ACTIONS_ROW, CardAction } from '@/components/ui/card-actions';
import type { StatusLook } from './labels';

export interface EntryAction {
  label: string;
  /** What it removes does not come back. */
  isDestructive?: boolean;
  onPress: () => void;
}

interface EntryCardProps {
  title: string;
  status: StatusLook;
  /** What there is to know, a line each. */
  lines: (string | null)[];
  /** What the entry is, for a screen reader: said after the name of each action. */
  name: string;
  actions?: EntryAction[];
  /** Opens the entry: the whole card is then pressed, and an arrow says so. */
  open?: Omit<EntryAction, 'isDestructive'>;
  /** What people wrote about it, and what to know before acting. */
  children?: ReactNode;
}

/** An entry of the staff file: a contract, a leave or a payslip. */
export function EntryCard({
  title,
  status,
  lines,
  name,
  actions = [],
  open,
  children,
}: EntryCardProps) {
  const { t } = useTranslation();
  const named = (label: string) => t('common.labelled', { label, value: name });
  return (
    <Card
      style={{ marginBottom: 12, gap: 4 }}
      onPress={open?.onPress}
      accessibilityLabel={open ? named(open.label) : undefined}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <Text variant="cardTitle" style={{ flex: 1 }}>
          {title}
        </Text>
        <StatusChip {...status} />
        {open ? <Icon name="forward" tone="muted" /> : null}
      </View>
      {lines.map((line) =>
        line ? (
          <Text key={line} variant="hint">
            {line}
          </Text>
        ) : null,
      )}
      {children}
      {actions.length > 0 ? (
        <View style={CARD_ACTIONS_ROW}>
          {actions.map(({ label, isDestructive, onPress }) => (
            <CardAction
              key={label}
              label={label}
              name={named(label)}
              tone={isDestructive ? 'negative' : 'action'}
              onPress={onPress}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}
