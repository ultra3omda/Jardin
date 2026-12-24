import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View, type ViewStyle } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import type { UnpaidInstalment } from '@/lib/api/fees';
import { formatDay } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { formatAmount } from '@/lib/school/money';

interface UnpaidRowProps {
  instalment: UnpaidInstalment;
  isTicked: boolean;
  onToggle: () => void;
}

/** What a family owes for one instalment, with a box to tick to do something about it. */
export function UnpaidRow({ instalment, isTicked, onToggle }: UnpaidRowProps) {
  const { t } = useTranslation();
  const { studentName, studentLeft, className, feeName, label } = instalment;
  const { amount, installmentAmount, dueDate, schoolYear } = instalment;
  const what = listOf([className, feeName, label].filter((text) => text !== null));
  const left = formatAmount(amount);
  const owed =
    amount < installmentAmount
      ? t('unpaid.leftOf', { left, amount: formatAmount(installmentAmount) })
      : left;
  const due = t('payments.due', { day: formatDay(dueDate) });
  const gone = studentLeft ? [t('unpaid.gone')] : [];
  return (
    <TickBox
      name={listOf([studentName, what, owed, due, schoolYear, ...gone])}
      isTicked={isTicked}
      onToggle={onToggle}
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: isTicked ? colors.action : colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{studentName}</Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 4 }}>{what}</Text>
      <Text style={{ fontSize: 14, color: colors.ink[700], marginTop: 4 }}>{owed}</Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          columnGap: 12,
          marginTop: 2,
        }}
      >
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>{due}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>{schoolYear}</Text>
      </View>
      {gone.map((text) => (
        <View key={text} style={{ marginTop: 6 }}>
          <StatusChip label={text} color={colors.ink[500]} />
        </View>
      ))}
    </TickBox>
  );
}

interface EveryUnpaidProps {
  instalments: UnpaidInstalment[];
  isTicked: boolean;
  onToggle: () => void;
}

/** How much is late in all, with a box that ticks the whole list. */
export function EveryUnpaid({ instalments, isTicked, onToggle }: EveryUnpaidProps) {
  const { t } = useTranslation();
  const total = instalments.reduce((sum, { amount }) => sum + amount, 0);
  const summary = t('unpaid.summary', { count: instalments.length, amount: formatAmount(total) });
  return (
    <TickBox
      name={listOf([t('unpaid.selectAll'), summary])}
      isTicked={isTicked}
      onToggle={onToggle}
      style={{ paddingHorizontal: 15, paddingVertical: 10, marginBottom: 6 }}
    >
      <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink[900] }}>
        {t('unpaid.selectAll')}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>{summary}</Text>
    </TickBox>
  );
}

interface TickBoxProps {
  /** All that is written beside the box: a screen reader says it at once. */
  name: string;
  isTicked: boolean;
  onToggle: () => void;
  style: ViewStyle;
  children: ReactNode;
}

function TickBox({ name, isTicked, onToggle, style, children }: TickBoxProps) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      // Rather than `accessibilityState`, which the web build ignores.
      aria-checked={isTicked}
      accessibilityLabel={name}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: isTicked ? colors.action : colors.outline,
          backgroundColor: isTicked ? colors.action : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isTicked ? <Ionicons name="checkmark" size={16} color={colors.white} /> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}
