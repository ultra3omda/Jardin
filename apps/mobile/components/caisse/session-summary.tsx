import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { isoDateIn } from '@ecole-saas/shared';
import { colors, radius, tintOf } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import type { CashMovement, CashSession } from '@/lib/api/cash-register';
import { clockTimeIn, formatDay, formatMoment, useSchoolTimeZone } from '@/lib/api/school-day';
import { listOf } from '@/lib/i18n/punctuation';
import { formatAmount } from '@/lib/school/money';

/** What the open cash desk should hold, and why. */
export function SessionSummary({ session }: { session: CashSession }) {
  const { t } = useTranslation();
  const zone = useSchoolTimeZone();
  const { openedAt, openedByName, openingFloat, movements, liveExpected } = session;
  const moment = formatMoment(openedAt, zone);
  return (
    <View>
      <View style={{ gap: 6, marginBottom: 12 }}>
        <StatusChip label={t('caisse.isOpen')} color={colors.success} />
        <Text style={{ fontSize: 13, color: colors.ink[700] }}>
          {openedByName
            ? t('caisse.openedBy', { moment, name: openedByName })
            : t('caisse.openedOn', { moment })}
        </Text>
      </View>
      <Total label={t('caisse.float')} amount={openingFloat} />
      <Total
        label={t('caisse.totals.INCOME')}
        amount={session.totalIncome}
        color={colors.success}
      />
      <Total
        label={t('caisse.totals.EXPENSE')}
        amount={session.totalExpense}
        color={colors.warning}
      />
      <Total label={t('caisse.expected')} amount={liveExpected} isMain />

      <Text
        accessibilityRole="header"
        style={{
          fontSize: 13,
          fontWeight: '700',
          color: colors.ink[700],
          marginTop: 20,
          marginBottom: 10,
        }}
      >
        {t('caisse.movements', { number: movements.length })}
      </Text>
      {movements.length === 0 ? (
        <Text style={{ fontSize: 13, color: colors.ink[500] }}>{t('caisse.noMovement')}</Text>
      ) : (
        movements.map((movement) => <MovementRow key={movement.id} movement={movement} />)
      )}
    </View>
  );
}

interface TotalProps {
  label: string;
  amount: number;
  color?: string;
  /** The amount people come for. */
  isMain?: boolean;
}

function Total({ label, amount, color = colors.ink[900], isMain = false }: TotalProps) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: isMain ? colors.action : colors.line,
        paddingVertical: 13,
        paddingHorizontal: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: colors.ink[700] }}>
        {label}
      </Text>
      <Text style={{ fontSize: isMain ? 16 : 15, fontWeight: '700', color }}>
        {formatAmount(amount)}
      </Text>
    </View>
  );
}

function MovementRow({ movement }: { movement: CashMovement }) {
  const { t } = useTranslation();
  const zone = useSchoolTimeZone();
  const { kind, label, amount, createdAt, createdByName } = movement;
  const isIncome = kind === 'INCOME';
  const color = isIncome ? colors.success : colors.warning;
  const at = new Date(createdAt);
  const moment = t('common.momentAt', {
    day: formatDay(isoDateIn(zone, at)),
    time: clockTimeIn(zone, at),
  });
  const recorded = listOf(createdByName ? [moment, createdByName] : [moment]);
  return (
    <View
      accessible
      accessibilityLabel={listOf([
        t(`caisse.kinds.${kind}`),
        label,
        formatAmount(amount),
        recorded,
      ])}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: tintOf(color),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons
          name={isIncome ? 'arrow-down-outline' : 'arrow-up-outline'}
          size={18}
          color={color}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink[900] }}>{label}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>{recorded}</Text>
      </View>
      <Text style={{ fontSize: 14, fontWeight: '700', color }}>
        {isIncome ? '+' : '−'}
        {formatAmount(amount)}
      </Text>
    </View>
  );
}
