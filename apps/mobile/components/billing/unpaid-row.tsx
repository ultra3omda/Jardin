import { RADIUS_PX } from '@ecole-saas/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Choice, Icon, StatusChip, Text, haptic, semantic, useTheme } from '@klasso/ui-mobile';
import type { UnpaidInstalment } from '@/lib/api/fees';
import { formatDay } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { formatAmount } from '@/lib/school/money';

/** Side of the box that is ticked; the row around it is what a finger presses. */
const BOX = 24;
const TICK = 16;

const CARD: ViewStyle = {
  borderRadius: RADIUS_PX.container,
  borderWidth: 1,
  padding: 16,
  marginBottom: 12,
};

/** The day at the start and the year at the end, or one under the other when the text is large. */
const APART: ViewStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  columnGap: 12,
};

interface UnpaidRowProps {
  instalment: UnpaidInstalment;
  isTicked: boolean;
  onToggle: () => void;
  /** Where late and still to come stand in one list, each row says which it is. */
  withState?: boolean;
}

/** What a family owes for one instalment, with a box to tick to do something about it. */
export function UnpaidRow({ instalment, isTicked, onToggle, withState = false }: UnpaidRowProps) {
  const { t } = useTranslation();
  const theme = useTheme();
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
  // « Late » is what the school says of the instalment: it is not worked out here.
  const state = instalment.overdue ? 'OVERDUE' : 'PENDING';
  // An instalment has words of its own: where an invoice is « vencida », it is « vencido ».
  const stands = withState ? [t(`unpaid.state.${state}`)] : [];
  return (
    <TickBox
      name={listOf([studentName, what, owed, due, schoolYear, ...stands, ...gone])}
      isTicked={isTicked}
      onToggle={onToggle}
      style={{
        ...CARD,
        backgroundColor: isTicked ? theme.primaryTint : semantic.card,
        borderColor: isTicked ? theme.primary : semantic.hairline,
      }}
    >
      <Text variant="cardTitle">{studentName}</Text>
      <Text variant="hint" tone="muted">
        {what}
      </Text>
      <Text style={{ marginTop: 4 }}>{owed}</Text>
      <View style={APART}>
        <Text variant="hint" tone="muted">
          {due}
        </Text>
        <Text variant="hint" tone="muted">
          {schoolYear}
        </Text>
      </View>
      <Marks state={state} stands={stands} gone={gone} />
    </TickBox>
  );
}

interface MarksProps {
  state: 'OVERDUE' | 'PENDING';
  /** The word of the state, where the list says it. */
  stands: string[];
  /** That the pupil has left the school. */
  gone: string[];
}

/** Under what is owed: where the instalment stands, and what is to know of the pupil. */
function Marks({ state, stands, gone }: MarksProps) {
  if (stands.length + gone.length === 0) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
      {stands.map((text) => (
        <StatusChip key={text} domain="installment" value={state} label={text} />
      ))}
      {/* Said of the pupil, not of the money: it calls for nothing. */}
      {gone.map((text) => (
        <StatusChip key={text} role="neutral" label={text} />
      ))}
    </View>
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
      // As far in as the boxes of the rows, which stand inside the border of a card.
      style={{ paddingHorizontal: 17, paddingVertical: 12, marginBottom: 4 }}
    >
      <Text variant="cardTitle">{t('unpaid.selectAll')}</Text>
      <Text variant="hint" tone="muted">
        {summary}
      </Text>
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
  const theme = useTheme();
  return (
    <Choice
      role="checkbox"
      isChosen={isTicked}
      onPress={() => {
        haptic('selection');
        onToggle();
      }}
      accessibilityLabel={name}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}
    >
      <View
        style={{
          width: BOX,
          height: BOX,
          borderRadius: RADIUS_PX.mark,
          borderWidth: 2,
          borderColor: isTicked ? theme.primary : semantic.control,
          backgroundColor: isTicked ? theme.primary : semantic.card,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isTicked ? <Icon name="check" size={TICK} color={theme.onPrimary} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
    </Choice>
  );
}
