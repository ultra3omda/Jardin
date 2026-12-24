import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';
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
  /** What people wrote about it, and what to know before acting. */
  children?: ReactNode;
}

/** An entry of the staff file: a contract, a leave or a payslip. */
export function EntryCard({ title, status, lines, name, actions = [], children }: EntryCardProps) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
        gap: 4,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
          {title}
        </Text>
        <StatusChip {...status} />
      </View>
      {lines.map((line) =>
        line ? (
          <Text key={line} style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700] }}>
            {line}
          </Text>
        ) : null,
      )}
      {children}
      {actions.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 6 }}>
          {actions.map((action) => (
            <CardAction key={action.label} {...action} name={name} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function CardAction({ label, isDestructive, name, onPress }: EntryAction & { name: string }) {
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('common.labelled', { label, value: name })}
      hitSlop={8}
    >
      <Text
        style={{
          fontSize: 13,
          fontWeight: '600',
          color: isDestructive ? PROBLEM_TEXT : colors.teal[700],
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
