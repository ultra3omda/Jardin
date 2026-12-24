import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import type { UnpaidInstallment } from '@/lib/api/fees';
import { formatDay } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { formatAmount } from '@/lib/school/money';

interface UnpaidRowProps {
  instalment: UnpaidInstallment;
  isSelected: boolean;
  onToggle: () => void;
}

/** What a family still owes, with a box to tick to remind it. */
export function UnpaidRow({ instalment, isSelected, onToggle }: UnpaidRowProps) {
  const { t } = useTranslation();
  const { studentName, feeName, label, amount, overdue, dueDate } = instalment;
  const what = listOf([feeName, label]);
  const due = t('payments.due', { day: formatDay(dueDate) });
  const spoken = [studentName, what, formatAmount(amount), due];
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      // Rather than `accessibilityState`, which the web build ignores.
      aria-checked={isSelected}
      accessibilityLabel={listOf(overdue ? [...spoken, t('unpaid.late')] : spoken)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: isSelected ? colors.action : colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Box isTicked={isSelected} />
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
            {studentName}
          </Text>
          {overdue ? <StatusChip label={t('unpaid.late')} color={colors.danger} /> : null}
        </View>
        <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 4 }}>{what}</Text>
        <Text style={{ fontSize: 14, color: colors.ink[700], marginTop: 4 }}>
          {formatAmount(amount)}
        </Text>
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>{due}</Text>
      </View>
    </Pressable>
  );
}

function Box({ isTicked }: { isTicked: boolean }) {
  return (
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
  );
}
